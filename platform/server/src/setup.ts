import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Config } from './config.js';
import { loadTeamRepos } from './projects.js';
import type { GitHub } from './github.js';
import { BundleError, exportBundle, importBundle, parseTunnelToken, type SettingsStore } from './settings.js';

/**
 * The setup page (/setup): everything that used to be a manual step after installing.
 *
 *   1. Connect GitHub: one click creates the "FRC 190 Training" GitHub App from a manifest (GitHub's
 *      app-manifest flow hands back its id, key, webhook secret and login client), then one more
 *      installs it on the org. The App also signs students in, so there is no OAuth App.
 *   2. Cloudflare Tunnel: paste the token once.
 *   3. Export / import: copy a finished setup to another machine (the pit computer).
 *   4. Load test: act like several students at once (loadtest.ts) and suggest MAX_CONCURRENT_BUILDS.
 *
 * Who can use it: only someone with the setup code (the FRC 190 Training Server app opens a link with it;
 * only admins can read it), and never through the tunnel: requests that came through Cloudflare
 * get a 404, so it only works on this computer or the local network.
 */

export type SetupDeps = {
  config: Config;
  store: SettingsStore;
  /** The App client, when GitHub is set up. */
  github?: Pick<GitHub, 'findInstallation' | 'orgPrivacyWarnings' | 'installationPermissions'> & Partial<Pick<GitHub, 'unreachableRepos'>>;
  /** Restart with the new settings (GitHub changed). */
  reload: () => void;
  /** Random per process; /healthz returns it, so the page can tell whether the tunnel reaches us. */
  instance: string;
};

const SETUP_COOKIE = 'frc190_setup';
const STATE_COOKIE = 'frc190_setup_state';

/**
 * GitHub App permissions the server needs. organization_administration: read is only for the setup
 * page's privacy check (the org's base permission). An App made before a permission was added here
 * lacks it: the setup page lists what's missing (missingPermissions) and links to where to add it.
 */
export const APP_PERMISSIONS = {
  administration: 'write',
  contents: 'write',
  members: 'read',
  // Toolchain-update PRs on student repos (toolchain-updates.ts).
  pull_requests: 'write',
  metadata: 'read',
  organization_administration: 'read',
} as const;

export function appManifest(opts: { name: string; config: Config; setupOrigin: string }) {
  const { config, setupOrigin } = opts;
  return {
    name: opts.name,
    url: config.SITE_ORIGIN,
    description: 'Training IDE for FRC 190: signs students in, creates their training repos, and saves their work.',
    hook_attributes: { url: `${config.API_ORIGIN}/webhooks/github`, active: true },
    // Where GitHub sends the browser after creating the App (with a code to collect its secrets),
    // and after it is installed.
    redirect_url: `${setupOrigin}/setup/github/callback`,
    setup_url: `${setupOrigin}/setup`,
    callback_urls: [`${config.API_ORIGIN}/auth/callback`],
    public: false,
    default_permissions: APP_PERMISSIONS,
    default_events: ['push'],
    request_oauth_on_install: false,
    setup_on_update: false,
  };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function sameCode(a: string | undefined, b: string): boolean {
  if (!a) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Restarts the tunnel container so it picks up a new token right away. */
function restartTunnel(): Promise<void> {
  return new Promise((resolve) => {
    execFile(
      'docker',
      ['ps', '-aq', '--filter', 'label=com.docker.compose.project=frc190-training', '--filter', 'label=com.docker.compose.service=tunnel'],
      (err, out) => {
        const ids = err ? [] : out.split('\n').filter(Boolean);
        if (!ids.length) return resolve();
        execFile('docker', ['restart', ...ids], () => resolve());
      },
    );
  });
}

type Reach = 'this' | 'other' | 'down';

async function tunnelReach(config: Config, instance: string): Promise<Reach> {
  try {
    const res = await fetch(`${config.API_ORIGIN}/healthz`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return 'down';
    const body = (await res.json()) as { instance?: string };
    return body.instance === instance ? 'this' : 'other';
  } catch {
    return 'down';
  }
}

/** Checks a request carries the setup cookie (and our Origin, for a POST); answers it if not. */
export type SetupGuard = (req: FastifyRequest, reply: FastifyReply, opts?: { post?: boolean }) => boolean;

export async function setupRoutes(app: FastifyInstance, deps: SetupDeps): Promise<SetupGuard> {
  const { config, store } = deps;
  const code = store.setupCode();

  /** http(s)://host the admin's browser used, for GitHub to send them back to. */
  const originOf = (req: FastifyRequest): string | undefined => {
    const host = req.headers.host ?? '';
    return /^[A-Za-z0-9.\-[\]:]+$/.test(host) ? `${req.protocol}://${host}` : undefined;
  };

  const guard: SetupGuard = (req, reply, opts = {}) => {
    // Through Cloudflare: pretend there's nothing here.
    if (req.headers['cf-ray'] || req.headers['cf-connecting-ip']) {
      reply.code(404).send();
      return false;
    }
    if (!sameCode(req.cookies[SETUP_COOKIE], code)) {
      reply
        .code(403)
        .type('text/html')
        .send(page('Setup code needed', `<p>Open this page from the FRC 190 Training Server app (Setup → Open the setup page in a browser). Its link has the setup code in it.</p>`));
      return false;
    }
    // Forms on this page are posted with fetch; another site can't make the browser do that with
    // our Origin (and a SameSite=Lax cookie isn't sent on another site's POST besides).
    if (opts.post && req.headers.origin !== originOf(req)) {
      reply.code(403).send({ error: 'origin not allowed' });
      return false;
    }
    return true;
  };

  async function status() {
    const s = store.read();
    let installed: boolean | undefined;
    let githubError: string | undefined;
    let privacy: string[] | undefined;
    let missing: string[] | undefined;
    let unreachable: string[] | undefined;
    if (s.github && deps.github) {
      try {
        installed = Boolean(await deps.github.findInstallation());
      } catch (err) {
        githubError = (err as Error).message;
      }
      if (installed) {
        try {
          privacy = await deps.github.orgPrivacyWarnings();
        } catch {
          privacy = undefined; // the App's organization_administration permission isn't accepted yet
        }
        missing = await deps.github
          .installationPermissions()
          .then((granted) => missingPermissions(granted))
          .catch(() => undefined);
        // The team robot repos students can open in the IDE (team-repos.json).
        const teamRepos = [...loadTeamRepos(config.TRAINING_DIR).repos.values()].map((r) => r.repo);
        unreachable = await deps.github.unreachableRepos?.(teamRepos).catch(() => undefined);
      }
    }
    const tokenSaved = Boolean(store.tunnelToken());
    return {
      org: config.GITHUB_ORG,
      siteOrigin: config.SITE_ORIGIN,
      apiOrigin: config.API_ORIGIN,
      github: s.github ? { slug: s.github.slug, installed, error: githubError, privacy, missing, unreachable } : undefined,
      tunnel: { saved: tokenSaved, reach: tokenSaved ? await tunnelReach(config, deps.instance) : ('down' as Reach) },
    };
  }

  // The link the app opens: trade the code in the URL for a cookie, so it doesn't
  // sit in the address bar or history.
  app.get('/setup', async (req, reply) => {
    const q = z.object({ code: z.string().optional(), next: z.enum(['github']).optional() }).parse(req.query);
    if (q.code !== undefined) {
      if (req.headers['cf-ray']) return reply.code(404).send();
      if (!sameCode(q.code, code)) return reply.code(403).type('text/html').send(page('Wrong setup code', '<p>That link is out of date. Open it again from the FRC 190 Training Server app (Setup).</p>'));
      // Lax, not Strict: GitHub sends the browser back here (after creating and installing the
      // App), and a Strict cookie isn't sent on that redirect. POSTs still need our Origin.
      reply.setCookie(SETUP_COOKIE, code, { httpOnly: true, sameSite: 'lax', path: '/setup', maxAge: 12 * 3600 });
      // The app's "Connect GitHub" button goes straight on to GitHub.
      return reply.redirect(q.next === 'github' ? '/setup/github/start' : '/setup');
    }
    if (!guard(req, reply)) return;
    return reply.type('text/html').send(setupPage(await status()));
  });

  app.get('/setup/status', async (req, reply) => {
    if (!guard(req, reply)) return;
    return status();
  });

  // Load test (loadtest.ts), run as a child process; the page polls its output. One at a time.
  let loadTest: { proc: ChildProcess; output: string; running: boolean } | undefined;
  const LOAD_TEST_OUTPUT_MAX = 200_000;
  app.addHook('onClose', async () => {
    if (loadTest?.running) loadTest.proc.kill('SIGINT');
  });

  app.get('/setup/load-test', async (req, reply) => {
    if (!guard(req, reply)) return;
    return { running: loadTest?.running ?? false, output: loadTest?.output ?? '' };
  });

  app.post('/setup/load-test', async (req, reply) => {
    if (!guard(req, reply, { post: true })) return;
    if (loadTest?.running) return reply.code(409).send({ error: 'A load test is already running.' });
    const parsed = z
      .object({
        students: z.coerce.number().int().min(1).max(40),
        minutes: z.coerce.number().int().min(1).max(30),
        builds: z.string().regex(/^\d{1,2}(,\d{1,2})*$/, 'Build limits: numbers separated by commas, e.g. 2,4,6'),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'bad request' });
    const q = parsed.data;
    // dist/loadtest.js in production; src/loadtest.ts under tsx (execArgv carries its loader).
    const script = path.join(import.meta.dirname, `loadtest${path.extname(import.meta.filename)}`);
    const proc = spawn(process.execPath, [...process.execArgv, script, '--students', String(q.students), '--minutes', String(q.minutes), '--builds', q.builds], {
      env: process.env,
    });
    const lt = { proc, output: '', running: true };
    loadTest = lt;
    const append = (d: Buffer) => {
      lt.output = (lt.output + d.toString()).slice(-LOAD_TEST_OUTPUT_MAX);
    };
    proc.stdout!.on('data', append);
    proc.stderr!.on('data', append);
    proc.on('close', (code) => {
      lt.running = false;
      if (code) lt.output += `\n(exited with code ${code})\n`;
    });
    return { ok: true };
  });

  app.post('/setup/load-test/stop', async (req, reply) => {
    if (!guard(req, reply, { post: true })) return;
    // The load test cleans up its containers on the first SIGINT.
    if (loadTest?.running) loadTest.proc.kill('SIGINT');
    return { ok: true };
  });

  // Step 1: send the admin to GitHub with the App's manifest.
  app.get('/setup/github/start', async (req, reply) => {
    if (!guard(req, reply)) return;
    const { name } = z.object({ name: z.string().trim().min(1).max(34).default('FRC 190 Training') }).parse(req.query);
    const setupOrigin = originOf(req);
    if (!setupOrigin) return reply.code(400).send('bad Host header');
    const state = crypto.randomBytes(16).toString('base64url');
    reply.setCookie(STATE_COOKIE, state, { httpOnly: true, sameSite: 'lax', path: '/setup', maxAge: 1800 });
    const manifest = JSON.stringify(appManifest({ name, config, setupOrigin }));
    const action = `https://github.com/organizations/${encodeURIComponent(config.GITHUB_ORG)}/settings/apps/new?state=${state}`;
    return reply.type('text/html').send(
      page(
        'Creating the GitHub App',
        `<p>Sending you to GitHub to create the App…</p>
<form id="f" method="post" action="${esc(action)}"><input type="hidden" name="manifest" value="${esc(manifest)}"><button>Continue to GitHub</button></form>
<script>document.getElementById('f').submit()</script>`,
      ),
    );
  });

  // GitHub created the App: collect its id, key and secrets, then go install it on the org.
  app.get('/setup/github/callback', async (req, reply) => {
    if (!guard(req, reply)) return;
    const { code: ghCode, state } = z.object({ code: z.string().regex(/^[\w-]+$/), state: z.string() }).parse(req.query);
    if (state !== req.cookies[STATE_COOKIE]) {
      return reply.code(400).type('text/html').send(page('Expired', '<p>That took too long. <a href="/setup">Start again</a>.</p>'));
    }
    const res = await fetch(`https://api.github.com/app-manifests/${ghCode}/conversions`, {
      method: 'POST',
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'frc190-training-server' },
    });
    if (!res.ok) {
      return reply.code(502).type('text/html').send(page('GitHub said no', `<p>GitHub returned ${res.status}. <a href="/setup">Try again</a>.</p>`));
    }
    const app_ = (await res.json()) as {
      id: number;
      slug: string;
      client_id: string;
      client_secret: string;
      webhook_secret: string;
      pem: string;
    };
    store.update({
      github: {
        appId: String(app_.id),
        slug: app_.slug,
        clientId: app_.client_id,
        clientSecret: app_.client_secret,
        webhookSecret: app_.webhook_secret,
        privateKey: app_.pem,
      },
    });
    reply.clearCookie(STATE_COOKIE, { path: '/setup' });
    setImmediate(deps.reload);
    // GitHub sends them back to /setup (the App's setup URL) once it's installed.
    return reply.redirect(`https://github.com/apps/${encodeURIComponent(app_.slug)}/installations/new`);
  });

  // Step 2: the tunnel token.
  app.post('/setup/tunnel', async (req, reply) => {
    if (!guard(req, reply, { post: true })) return;
    const { token } = z.object({ token: z.string().max(4096) }).parse(req.body);
    const parsed = parseTunnelToken(token);
    if (!parsed) return reply.code(400).send({ error: "That isn't a tunnel token. Copy it from the tunnel's page in Cloudflare (Networking → Tunnels → your tunnel → Tunnel token)." });
    store.saveTunnelToken(parsed.token);
    await restartTunnel();
    return { ok: true, tunnelId: parsed.tunnelId };
  });

  // Step 3: copy the setup to another machine.
  const Passphrase = z.string().min(8, 'Use a passphrase of at least 8 characters.').max(200);

  app.post('/setup/export', async (req, reply) => {
    if (!guard(req, reply, { post: true })) return;
    const { passphrase } = z.object({ passphrase: Passphrase }).parse(req.body);
    const s = store.read();
    if (!s.github) return reply.code(409).send({ error: 'Connect GitHub first: there is nothing to export yet.' });
    return { file: exportBundle({ settings: { ...s, sessionSecret: store.sessionSecret() }, tunnelToken: store.tunnelToken() }, passphrase) };
  });

  app.post('/setup/import', async (req, reply) => {
    if (!guard(req, reply, { post: true })) return;
    const { file, passphrase } = z.object({ file: z.string().max(64 * 1024), passphrase: Passphrase }).parse(req.body);
    let content;
    try {
      content = importBundle(file, passphrase);
    } catch (err) {
      if (err instanceof BundleError) return reply.code(400).send({ error: err.message });
      throw err;
    }
    store.update(content.settings);
    if (content.tunnelToken) {
      store.saveTunnelToken(content.tunnelToken);
      await restartTunnel();
    }
    setImmediate(deps.reload);
    return { ok: true };
  });

  return guard;
}

// ---- the page ------------------------------------------------------------------------------

type Status = {
  org: string;
  siteOrigin: string;
  apiOrigin: string;
  github?: { slug: string; installed?: boolean; error?: string; privacy?: string[]; missing?: string[]; unreachable?: string[] };
  tunnel: { saved: boolean; reach: Reach };
};

function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · FRC 190 training server</title>
<style>
:root{color-scheme:light dark;--fg:#1b1b1f;--muted:#5d5d66;--bg:#fafafa;--card:#fff;--line:#e3e3e8;--ok:#1a7f37;--warn:#9a6700;--accent:#0b5cad}
@media (prefers-color-scheme:dark){:root{--fg:#e8e8ec;--muted:#a0a0aa;--bg:#141417;--card:#1c1c20;--line:#2e2e34;--ok:#3fb950;--warn:#d29922;--accent:#58a6ff}}
body{font:16px/1.5 system-ui,sans-serif;color:var(--fg);background:var(--bg);margin:0;padding:2rem 1rem}
main{max-width:44rem;margin:0 auto}h1{font-size:1.5rem;margin:0 0 .25rem}.sub{color:var(--muted);margin:0 0 1.5rem}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:1rem 1.25rem;margin:0 0 1rem}
h2{font-size:1.1rem;margin:0 0 .5rem;display:flex;gap:.5rem;align-items:center}
.badge{font-size:.8rem;font-weight:600;padding:.1rem .5rem;border-radius:99px;border:1px solid currentColor}
.ok{color:var(--ok)}.warn{color:var(--warn)}.muted{color:var(--muted)}
input[type=text],input[type=password],textarea{font:inherit;width:100%;box-sizing:border-box;padding:.45rem .6rem;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
button,.button{font:inherit;font-weight:600;padding:.45rem .9rem;border-radius:6px;border:0;background:var(--accent);color:#fff;cursor:pointer;text-decoration:none;display:inline-block}
button.secondary{background:transparent;color:var(--accent);border:1px solid var(--line)}
form{display:grid;gap:.5rem;margin:.5rem 0}.row{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}
.msg{min-height:1.5em}code{font-size:.9em}a{color:var(--accent)}[hidden]{display:none!important}
#lt-form label{display:grid;gap:.2rem}#lt-form input{width:7rem}
</style></head><body><main>${body}</main></body></html>`;
}

const LEVEL = { read: 1, write: 2, admin: 3 } as Record<string, number>;

/** APP_PERMISSIONS the installation doesn't have (or has at a lower level), e.g. "pull_requests: write". */
export function missingPermissions(granted: Record<string, string | undefined>): string[] {
  return Object.entries(APP_PERMISSIONS)
    .filter(([name, level]) => (LEVEL[granted[name] ?? ''] ?? 0) < LEVEL[level])
    .map(([name, level]) => `${name}: ${level}`);
}

/** An App made before a permission was added needs it added on the App, then accepted by the org. */
export function permissionsNote(org: string, slug: string, missing: string[] | undefined): string {
  if (!missing?.length) return '';
  const o = encodeURIComponent(org);
  return `<p class="warn">The App is missing ${missing.map((m) => `<code>${esc(m)}</code>`).join(', ')}. Add ${missing.length > 1 ? 'them' : 'it'} in <a href="https://github.com/organizations/${o}/settings/apps/${encodeURIComponent(slug)}/permissions">the App's permissions</a> (Save), then accept the request in <a href="https://github.com/organizations/${o}/settings/installations">installations</a> → ${esc(slug)} → Review request. Toolchain-update PRs need <code>pull_requests: write</code>.</p>`;
}

/** Student privacy: whether the org lets members see each other's training repos. */
/** Team robot repos (team-repos.json) the App can't reach: students can't open them in the IDE. */
export function teamReposNote(org: string, unreachable: string[] | undefined): string {
  if (!unreachable?.length) return '';
  const o = encodeURIComponent(org);
  return `<p class="warn">Students can't open ${unreachable.map((r) => `<code>${esc(r)}</code>`).join(', ')} in the IDE: the App can't see ${unreachable.length > 1 ? 'them' : 'it'}. In <a href="https://github.com/organizations/${o}/settings/installations">installations</a> → the App → Repository access, choose <b>All repositories</b> (or check the name in training/team-repos.json).</p>`;
}

export function privacyNote(org: string, slug: string, warnings: string[] | undefined): string {
  const settings = `https://github.com/organizations/${encodeURIComponent(org)}/settings/member_privileges`;
  if (warnings === undefined) {
    return `<p class="muted">Can't check whether students' repos are private: accept the App's new "Organization administration: read" permission (<a href="https://github.com/organizations/${encodeURIComponent(org)}/settings/installations">installations</a> → ${esc(slug)} → Review request).</p>`;
  }
  if (!warnings.length) return `<p class="ok">Students' repos are private: each student sees only their own.</p>`;
  return `<p class="warn"><b>Students can see each other's work.</b></p><ul class="warn">${warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><p>Fix it in <a href="${settings}">${esc(org)} → Member privileges</a> (see "Student privacy" in platform/README.md first: it changes access to the org's other repos too).</p>`;
}

function setupPage(s: Status): string {
  const gh = s.github;
  const githubDone = Boolean(gh?.installed);
  const tunnelDone = s.tunnel.reach === 'this';
  const badge = (done: boolean, text: string) => `<span class="badge ${done ? 'ok' : 'warn'}">${esc(text)}</span>`;

  const githubBody = !gh
    ? `<p>Creates the <b>FRC 190 Training</b> GitHub App on ${esc(s.org)}: it signs students in, creates their repos and saves their work. You need to be an owner of ${esc(s.org)}. GitHub asks you to confirm, then to install it.</p>
<form method="get" action="/setup/github/start"><label>App name (must be unique on GitHub)<input type="text" name="name" value="FRC 190 Training" maxlength="34"></label>
<div><button>Create the GitHub App</button></div></form>`
    : gh.installed
      ? `<p>The <a href="https://github.com/apps/${esc(gh.slug)}">${esc(gh.slug)}</a> App is installed on ${esc(s.org)}.</p>${privacyNote(s.org, gh.slug, gh.privacy)}${permissionsNote(s.org, gh.slug, gh.missing)}${teamReposNote(s.org, gh.unreachable)}`
      : `<p>The <a href="https://github.com/apps/${esc(gh.slug)}">${esc(gh.slug)}</a> App exists but isn't installed on ${esc(s.org)} yet.${gh.error ? ` <span class="warn">(${esc(gh.error)})</span>` : ''}</p>
<p><a class="button" href="https://github.com/apps/${esc(gh.slug)}/installations/new">Install it on ${esc(s.org)}</a></p>`;

  const reachText = { this: 'Connected', other: 'Reaches a different server', down: s.tunnel.saved ? 'Not reachable yet' : 'Not set up' }[s.tunnel.reach];
  const tunnelBody = `${
    s.tunnel.reach === 'other'
      ? `<p class="warn">${esc(s.apiOrigin)} answers, but from another server running the same tunnel. Only run one training server at a time: stop the other one.</p>`
      : s.tunnel.saved && !tunnelDone
        ? `<p class="muted">Token saved. It can take a minute to connect. If it stays like this, check the token and that ${esc(s.apiOrigin)} is a route on the tunnel.</p>`
        : ''
  }<p>In Cloudflare: Networking → Tunnels → your tunnel → copy the <b>Tunnel token</b>. It needs these routes: <code>${esc(new URL(s.apiOrigin).host)}</code> → <code>http://server:8787</code> and AdvantageScope → <code>http://ascope:5808</code>.</p>
<form data-post="/setup/tunnel"><input type="password" name="token" placeholder="${s.tunnel.saved ? 'Paste a new token to replace the saved one' : 'Paste the tunnel token'}" autocomplete="off" required>
<div class="row"><button>Save token</button><span class="msg"></span></div></form>`;

  const done = githubDone && tunnelDone;
  return page(
    'Set up',
    `<h1>FRC 190 training server</h1><p class="sub">${done ? `All set. Students sign in at <a href="${esc(s.siteOrigin)}/ide">${esc(new URL(s.siteOrigin).host)}/ide</a>.` : 'Two steps and it runs. This page updates by itself.'}</p>
<section><h2>1. GitHub ${badge(githubDone, githubDone ? 'Connected' : gh ? 'Install needed' : 'Not connected')}</h2>${githubBody}</section>
<section><h2>2. Cloudflare Tunnel ${badge(tunnelDone, reachText)}</h2>${tunnelBody}</section>
<section><h2>Another computer</h2>
<p>To run this on a second computer (the pit computer), export here and import there: no second GitHub App or tunnel. Only run one at a time: they share the same address.</p>
${gh ? `<form data-post="/setup/export" data-download="frc190-training-config.json"><input type="password" name="passphrase" placeholder="A passphrase to protect the file (8+ characters)" minlength="8" required>
<div class="row"><button class="secondary">Export setup</button><span class="msg"></span></div></form>` : ''}
<form data-post="/setup/import" data-file><input type="file" name="file" accept=".json,application/json" required><input type="password" name="passphrase" placeholder="The passphrase it was exported with" required>
<div class="row"><button class="secondary">Import setup</button><span class="msg"></span></div></form></section>
<section id="load-test"><h2>Load test</h2>
${githubDone
    ? `<p>Acts like several students at once: each gets a real sandbox, builds, simulates with Driver Station and AdvantageScope connected, and keeps editing and rebuilding. One round per build limit, then it suggests <code>MAX_CONCURRENT_BUILDS</code> (set it in the app's Settings). Run it when <b>no students are on</b>: it takes a few minutes per round and refuses to start while students' sandboxes are up.</p>
<form id="lt-form"><div class="row"><label>Students <input type="text" name="students" value="6" size="3" inputmode="numeric"></label>
<label>Minutes per round <input type="text" name="minutes" value="4" size="3" inputmode="numeric"></label>
<label>Build limits to try <input type="text" name="builds" value="2,4,6" size="8"></label></div>
<div class="row"><button>Start load test</button><button type="button" class="secondary" id="lt-stop" hidden>Stop</button><span class="msg"></span></div></form>
<pre id="lt-out" hidden style="max-height:28rem;overflow:auto;font-size:.8rem;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:.5rem"></pre>`
    : '<p class="muted">Available once GitHub is connected (the students start from the training template repo).</p>'}</section>
<script>
for (const f of document.querySelectorAll('form[data-post]')) f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = f.querySelector('.msg'); msg.textContent = 'Working…'; msg.className = 'msg muted';
  const body = {};
  for (const el of f.querySelectorAll('input[name]')) body[el.name] = el.type === 'file' ? await el.files[0].text() : el.value;
  const res = await fetch(f.dataset.post, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) { msg.textContent = out.error || (out.issues && out.issues[0] && out.issues[0].message) || 'Failed (' + res.status + ')'; msg.className = 'msg warn'; return; }
  if (f.dataset.download) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.file], { type: 'application/json' }));
    a.download = f.dataset.download; a.click(); msg.textContent = 'Downloaded. Keep the file and passphrase safe: together they unlock the GitHub App.'; msg.className = 'msg ok'; return;
  }
  msg.textContent = 'Saved.'; msg.className = 'msg ok'; f.reset(); setTimeout(() => location.reload(), 3000);
});
const ltForm = document.getElementById('lt-form');
if (ltForm) {
  const out = document.getElementById('lt-out'), stopBtn = document.getElementById('lt-stop'), msg = ltForm.querySelector('.msg'), startBtn = ltForm.querySelector('button:not([type])');
  let timer;
  const poll = async () => {
    const r = await fetch('/setup/load-test'); if (!r.ok) return;
    const s = await r.json();
    if (s.output) { out.hidden = false; const end = out.scrollTop + out.clientHeight >= out.scrollHeight - 4; out.textContent = s.output; if (end) out.scrollTop = out.scrollHeight; }
    stopBtn.hidden = !s.running; startBtn.disabled = s.running;
    msg.textContent = s.running ? 'Running…' : ''; msg.className = 'msg muted';
    clearTimeout(timer); if (s.running) timer = setTimeout(poll, 2000);
  };
  ltForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(ltForm));
    const res = await fetch('/setup/load-test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const o = await res.json().catch(() => ({}));
    if (!res.ok) { msg.textContent = o.error || (o.issues && o.issues[0] && o.issues[0].message) || 'Failed (' + res.status + ')'; msg.className = 'msg warn'; return; }
    poll();
  });
  stopBtn.addEventListener('click', async () => { await fetch('/setup/load-test/stop', { method: 'POST' }); msg.textContent = 'Stopping (cleaning up the sandboxes)…'; });
  poll();
}
${done ? '' : "setInterval(async () => { const r = await fetch('/setup/status'); if (!r.ok) return; const s = await r.json(); if ((s.github && s.github.installed) !== " + JSON.stringify(githubDone) + " || (s.tunnel.reach === 'this') !== " + JSON.stringify(tunnelDone) + ") location.reload(); }, 5000);"}
</script>`,
  );
}
