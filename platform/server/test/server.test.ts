import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import type { GitHubLike as GitHub } from '../src/server.js';
import type { Runner } from '../src/runner.js';
import { buildServer, redactSecrets } from '../src/server.js';
import { SESSION_COOKIE, encodeSession } from '../src/session.js';
import { SettingsStore } from '../src/settings.js';

const ROBOT = 'src/main/java/first/robot/Robot.java';
let tmp: string;
let app: Awaited<ReturnType<typeof buildServer>>;
const SECRET = 's'.repeat(32);
const LOCAL_TOKEN = 't'.repeat(48);

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@t' },
  }).trim();
}

/** A fake GitHub where "repos" are local bare repos created from a seed. */
function fakeGitHub(): GitHub {
  const repos = path.join(tmp, 'github');
  fs.mkdirSync(repos, { recursive: true });
  return {
    async ensureStudentRepo(_template: string, repo: string) {
      const dir = path.join(repos, `${repo}.git`);
      if (!fs.existsSync(dir)) {
        git(tmp, 'init', '--quiet', '--bare', '--initial-branch=main', dir);
        const seed = fs.mkdtempSync(path.join(tmp, 'seed-'));
        git(tmp, 'clone', '--quiet', dir, seed);
        // One folder per course, like Team-190/training-student.
        for (const folder of ['xrp', 'horse']) {
          fs.mkdirSync(path.join(seed, folder, 'src/main/java/first/robot'), { recursive: true });
          fs.writeFileSync(path.join(seed, folder, ROBOT), `// ${repo} ${folder}\n`);
        }
        git(seed, 'add', '-A');
        git(seed, 'commit', '--quiet', '-m', 'template');
        git(seed, 'push', '--quiet', 'origin', 'HEAD:main');
      }
      return `Team-190/${repo}`;
    },
    async authedUrl(fullName: string) {
      return path.join(repos, `${fullName.split('/')[1]}.git`);
    },
    webhooks: { on() {}, verifyAndReceive: async () => {} },
    // OAuth: the code is the profile name to return ("" for none).
    async userFromOAuthCode(code: string) {
      return { id: 42, login: 'dave', name: code === 'noname' ? null : code === 'blank' ? '  ' : code };
    },
    isOrgMember: async () => true,
    // Mentors are logins starting with "mentor" (taking someone off the team: see mentorTeam).
    isMentor: async (login: string) => login.startsWith('mentor') && !removedMentors.has(login),
    // alice's repo has an open update PR.
    async updateHost() {
      return {
        listUpdatePrs: async (repo: string) =>
          repo === 'student-alice'
            ? [{ number: 7, branch: 'update/abcd12345678', url: 'https://github.com/Team-190/student-alice/pull/7', title: 'Update your training courses' }]
            : [],
      };
    },
  } as unknown as GitHub;
}

const openedFiles: unknown[][] = [];
const removedMentors = new Set<string>();
const fakeSession = { touch() {}, attach() {}, on() {}, simRunning: false, editorAvailable: true, control: { send() {}, openFile: (...a: unknown[]) => void openedFiles.push(a) }, build: async () => ({ ok: true, diagnostics: [] }) };
const ended: string[] = [];
const fakeRunner = {
  session: async () => fakeSession,
  get: () => fakeSession,
  end: async (login: string, course: string) => void ended.push(`${login}/${course}`),
  queuedBuilds: 0,
  imageLabels: async () => ({ 'org.opencontainers.image.version': '1.0.77', 'frc190.deps': 'abc123', 'frc190.wpilib': '2027.0.0-alpha-8' }),
  shutdown: async () => {},
} as unknown as Runner;

const cookieFor = (login: string, id: number, mentor = false) => ({
  [SESSION_COOKIE]: encodeSession({ id, login, name: login, mentor }, SECRET),
});

beforeEach(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'srv-test-'));
  const config = loadConfig({
    SESSION_SECRET: SECRET,
    GITHUB_CLIENT_ID: 'x',
    GITHUB_CLIENT_SECRET: 'x',
    GITHUB_APP_ID: '1',
    GITHUB_APP_PRIVATE_KEY: 'BEGIN',
    GITHUB_APP_INSTALLATION_ID: '1',
    GITHUB_WEBHOOK_SECRET: 'x',
    WORKSPACES_DIR: path.join(tmp, 'workspaces'),
    AUTOSAVE_COMMIT_SECONDS: '3600',
    TOOLCHAIN_UPDATES_ON_START: 'false',
  });
  app = await buildServer({ config, github: fakeGitHub(), runner: fakeRunner, localToken: LOCAL_TOKEN });
});

afterEach(async () => {
  await app.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('server', () => {
  it('lists courses from training/*/course.json', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/courses' });
    expect(res.json().map((c: { id: string }) => c.id)).toContain('xrp');
  });

  it('lets the site (another origin) save and delete files: CORS allows PUT and DELETE', async () => {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/workspaces/xrp/file',
      headers: { origin: 'https://frc190code.com', 'access-control-request-method': 'PUT' },
    });
    const allowed = String(res.headers['access-control-allow-methods']);
    expect(allowed).toContain('PUT');
    expect(allowed).toContain('DELETE');
  });

  it('requires sign-in for workspaces', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open' });
    expect(res.statusCode).toBe(401);
  });

  it('rejects forged session cookies', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workspaces/xrp/open',
      cookies: { [SESSION_COOKIE]: 'eyJsb2dpbiI6ImFsaWNlIn0.forged' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('opens, edits, and checkpoints a student workspace', async () => {
    const cookies = cookieFor('alice', 1);
    const open = await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    expect(open.statusCode).toBe(200);
    expect(open.json().repo).toBe('Team-190/student-alice');
    expect(open.json().tree).toContainEqual({ path: ROBOT, writable: true });

    const put = await app.inject({ method: 'PUT', url: '/api/workspaces/xrp/file', cookies, payload: { path: ROBOT, content: 'hi\n' } });
    expect(put.statusCode).toBe(200);
    const cp = await app.inject({ method: 'POST', url: '/api/workspaces/xrp/checkpoint', cookies, payload: { message: 'Lesson 4 done' } });
    expect(cp.json()).toMatchObject({ status: 'ok', committed: true });
    expect(git(path.join(tmp, 'github', 'student-alice.git'), 'log', '-1', '--format=%s|%ae', 'main')).toBe(
      'Lesson 4 done|1+alice@users.noreply.github.com',
    );
  });

  it('shows a lesson TODO in the open editor', async () => {
    const cookies = cookieFor('alice', 1);
    const show = (payload: object, as = cookies) => app.inject({ method: 'POST', url: '/api/workspaces/xrp/show', cookies: as, payload });
    expect((await show({ file: ROBOT })).statusCode).toBe(409); // not open yet
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    openedFiles.length = 0;
    expect((await show({ file: ROBOT, find: 'TODO(05-x)' })).statusCode).toBe(200);
    expect(openedFiles).toEqual([[ROBOT, undefined, 'TODO(05-x)']]);
    expect((await show({ file: '../../etc/passwd' })).statusCode).toBe(404);
    expect((await app.inject({ method: 'POST', url: '/api/workspaces/xrp/show', payload: { file: ROBOT } })).statusCode).toBe(401);
    expect(openedFiles).toHaveLength(1);
  });

  it('opens a lesson beside the code when the editor asks, and refuses unknown ones', async () => {
    await app.ready();
    const cookies = cookieFor('bob', 2);
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    const sent: unknown[] = [];
    const sock = await app.injectWS(
      '/api/workspaces/xrp/console',
      { headers: { origin: 'https://frc190code.com', cookie: `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}` }, socket: { remoteAddress: '127.0.0.1' } } as never,
      { onInit: (ws) => ws.on('message', (d) => sent.push(JSON.parse(String(d)))) },
    );
    const ask = (req: object) => (fakeSession as unknown as { onControl: (r: object) => Promise<unknown> }).onControl({ id: 1, ...req });
    const lesson = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../training/templates/courses/xrp/course.json'), 'utf8')).lessons[0].id;
    await ask({ type: 'lesson', lesson });
    await ask({ type: 'openTool', tool: 'elastic' });
    await expect(ask({ type: 'lesson', lesson: 'nope' })).rejects.toThrow(/not part of this project/);
    await expect.poll(() => sent).toEqual([
      { type: 'ui', action: 'lesson', lesson },
      { type: 'ui', action: 'openTool', tool: 'elastic', auto: false },
    ]);
    sock.terminate();
  });

  it('accepts body-less POSTs forwarded as chunked with no Content-Type (Cloudflare Tunnel)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workspaces/xrp/open',
      cookies: cookieFor('carol', 3),
      headers: { 'transfer-encoding': 'chunked' },
      payload: '',
    });
    expect(res.statusCode).toBe(200);
    const bad = await app.inject({
      method: 'POST',
      url: '/api/workspaces/xrp/open',
      cookies: cookieFor('carol', 3),
      headers: { 'content-type': 'application/xml' },
      payload: '<x/>',
    });
    expect(bad.statusCode).toBe(415);
  });

  it('shows the reason for a 500 without leaking tokens', () => {
    const msg = redactSecrets(
      "Command failed: git clone https://x-access-token:ghs_abcdefghijklmnopqrstuvwxyz0123@github.com/Team-190/xrp-a.git: fatal: x",
    );
    expect(msg).toBe('Command failed: git clone https://***@github.com/Team-190/xrp-a.git: fatal: x');
    expect(redactSecrets('token ghs_abcdefghijklmnopqrstuvwxyz0123 bad')).toBe('token *** bad');
  });

  it("keeps students in their own workspace and repo", async () => {
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies: cookieFor('alice', 1) });
    await app.inject({ method: 'PUT', url: '/api/workspaces/xrp/file', cookies: cookieFor('alice', 1), payload: { path: ROBOT, content: 'alice secret\n' } });
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies: cookieFor('bob', 2) });
    const bob = await app.inject({ method: 'GET', url: `/api/workspaces/xrp/file?path=${ROBOT}`, cookies: cookieFor('bob', 2) });
    expect(bob.json().content).toBe('// student-bob xrp\n');
    const escape = await app.inject({ method: 'GET', url: `/api/workspaces/xrp/file?path=../../alice/xrp/${ROBOT}`, cookies: cookieFor('bob', 2) });
    expect(escape.statusCode).toBe(400);
  });

  it('blocks writes to the toolchain', async () => {
    const cookies = cookieFor('alice', 1);
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    const res = await app.inject({ method: 'PUT', url: '/api/workspaces/xrp/file', cookies, payload: { path: 'build.gradle', content: 'x' } });
    expect(res.statusCode).toBe(403);
  });

  it('rejects websockets opened from other sites', async () => {
    await app.ready();
    const closeCode = (url: string, origin: string) =>
      new Promise<number>((resolve) => {
        void app.injectWS(
          url,
          {
            headers: { origin, cookie: `${SESSION_COOKIE}=${cookieFor('alice', 1005)[SESSION_COOKIE]}` },
            socket: { remoteAddress: '127.0.0.1' },
          } as never,
          // Attach before the handshake finishes: the server closes immediately.
          { onInit: (ws) => ws.on('close', (code) => resolve(code)) },
        );
      });
    expect(await closeCode('/api/workspaces/xrp/console', 'https://evil.example')).toBe(4403);
    expect(await closeCode('/api/workspaces/xrp/halsim', 'https://ascope.frc190code.com')).toBe(4403);
    // AdvantageScope may reach NT4; it gets past the origin check (and stops at "sim not running").
    expect(await closeCode('/api/workspaces/xrp/nt/AdvantageScopeLite', 'https://ascope.frc190code.com')).toBe(4409);
  });

  it('tells an open IDE when a toolchain update is waiting', async () => {
    await app.ready();
    const cookies = cookieFor('alice', 1005);
    // The IDE connects its console, then opens the project; the PR lookup ends after /open returns.
    const event = new Promise<unknown>((resolve) => {
      void app.injectWS(
        '/api/workspaces/xrp/console',
        { headers: { origin: 'https://frc190code.com', cookie: `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}` }, socket: { remoteAddress: '127.0.0.1' } } as never,
        { onInit: (ws) => ws.on('message', (d) => resolve(JSON.parse(String(d)))) },
      );
    });
    const open = await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    expect(open.statusCode).toBe(200);
    expect(await event).toEqual({ type: 'git', event: 'toolchain-update' });
    const status = await app.inject({ method: 'GET', url: '/api/workspaces/xrp/status', cookies });
    expect(status.json().toolchainUpdate).toEqual({ url: 'https://github.com/Team-190/student-alice/pull/7', title: 'Update your training courses', kind: 'courses' });
  });

  it('refuses a sign-in whose GitHub profile has no name', async () => {
    const state = Buffer.from(JSON.stringify({ r: '/ide', n: 1 })).toString('base64url');
    const login = (code: string) =>
      app.inject({ method: 'GET', url: `/auth/callback?code=${code}&state=${state}`, cookies: { frc190_oauth_state: state } });
    for (const code of ['noname', 'blank']) {
      const res = await login(code);
      expect(res.statusCode).toBe(302);
      expect(res.headers.location).toContain('/ide?error=no-name');
      expect(String(res.headers['set-cookie'] ?? '')).not.toContain(`${SESSION_COOKIE}=`);
    }
    const ok = await login('Dave%20Smith');
    expect(ok.headers.location).not.toContain('error=');
    expect(String(ok.headers['set-cookie'] ?? '')).toContain(`${SESSION_COOKIE}=`);
  });

  it('warns open IDEs before an update restart, only for local callers with the token', async () => {
    await app.ready();
    const notice = (headers: Record<string, string>) =>
      app.inject({ method: 'POST', url: '/api/local/restart-notice', headers, payload: { seconds: 15, reason: 'a server update' } });
    expect((await notice({})).statusCode).toBe(403);
    expect((await notice({ 'x-local-token': 'wrong' })).statusCode).toBe(403);
    expect((await notice({ 'x-local-token': LOCAL_TOKEN, 'cf-ray': 'abc' })).statusCode).toBe(404);
    expect((await notice({ 'x-local-token': LOCAL_TOKEN })).json()).toEqual({ connected: 0 });

    const cookies = cookieFor('alice', 1005);
    const received = new Promise<unknown>((resolve) => {
      void app.injectWS(
        '/api/workspaces/xrp/console',
        { headers: { origin: 'https://frc190code.com', cookie: `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}` }, socket: { remoteAddress: '127.0.0.1' } } as never,
        { onInit: (ws) => ws.on('message', (d) => resolve(JSON.parse(String(d)))) },
      );
    });
    // The socket registers once the handshake ends; retry until the notice reaches it.
    let r = await notice({ 'x-local-token': LOCAL_TOKEN });
    for (let i = 0; i < 50 && r.json().connected === 0; i++) {
      await new Promise((ok) => setTimeout(ok, 20));
      r = await notice({ 'x-local-token': LOCAL_TOKEN });
    }
    expect(r.json()).toEqual({ connected: 1 });
    expect(await received).toEqual({ type: 'server', event: 'restarting', seconds: 15, reason: 'a server update' });
  });

  it('saves open workspaces when it shuts down', async () => {
    const cookies = cookieFor('alice', 1);
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    await app.inject({ method: 'PUT', url: '/api/workspaces/xrp/file', cookies, payload: { path: ROBOT, content: 'unsaved edit\n' } });
    await app.close();
    expect(git(path.join(tmp, 'github', 'student-alice.git'), 'log', '-1', '--format=%s', 'main')).toBe('Autosave before server restart');
  });

  it('reports what it is running', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/version' });
    expect(res.json()).toMatchObject({
      server: { version: 'dev' },
      runner: { version: '1.0.77', deps: 'abc123', wpilib: '2027.0.0-alpha-8' },
    });
  });

  it('only redirects back to the site after login', async () => {
    const res = await app.inject({ method: 'GET', url: '/auth/login?returnTo=https://evil.example' });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('github.com/login/oauth/authorize');
  });
});

describe('who is on, and signing people out', () => {
  let admin: Awaited<ReturnType<typeof buildServer>>;
  let store: SettingsStore;
  let setupCookies: Record<string, string>;
  const local = { host: 'localhost:8787', origin: 'http://localhost:8787' };

  async function build() {
    const config = loadConfig({
      SESSION_SECRET: SECRET,
      WORKSPACES_DIR: path.join(tmp, 'workspaces'),
      AUTOSAVE_COMMIT_SECONDS: '3600',
      TOOLCHAIN_UPDATES_ON_START: 'false',
      DEV_MODE: 'false',
    });
    return buildServer({ config, github: fakeGitHub(), runner: fakeRunner, setup: { config, store, reload: () => {}, instance: 'i' } });
  }

  beforeEach(async () => {
    ended.length = 0;
    store = new SettingsStore(path.join(tmp, 'state'));
    admin = await build();
    const res = await admin.inject({ url: `/setup?code=${store.setupCode()}`, headers: { host: local.host } });
    setupCookies = { frc190_setup: res.cookies.find((c) => c.name === 'frc190_setup')!.value };
  });

  afterEach(() => admin.close());

  it('lists people who are on, only with the setup code', async () => {
    expect((await admin.inject({ url: '/setup/people' })).statusCode).toBe(403);
    await admin.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies: cookieFor('alice', 1) });
    const res = await admin.inject({ url: '/setup/people', cookies: setupCookies });
    expect(res.json().people).toMatchObject([{ login: 'alice', active: true, projects: ['xrp'] }]);
  });

  it("keeps each person's own log, readable only with the setup code", async () => {
    const cookies = cookieFor('alice', 1);
    await admin.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    await admin.inject({ method: 'PUT', url: '/api/workspaces/xrp/file', cookies, payload: { path: ROBOT, content: 'edited\n' } });
    await admin.inject({ method: 'POST', url: '/api/workspaces/xrp/checkpoint', cookies, payload: { message: 'Drive forward' } });
    await admin.inject({ method: 'POST', url: '/setup/people/kick', cookies: setupCookies, headers: local, payload: { login: 'alice' } });

    expect((await admin.inject({ url: '/setup/students' })).statusCode).toBe(403);
    expect((await admin.inject({ url: '/setup/students/alice/log' })).statusCode).toBe(403);
    expect((await admin.inject({ url: '/setup/students', cookies: setupCookies })).json().students).toMatchObject([{ login: 'alice', on: false }]);
    const lines: string[] = (await admin.inject({ url: '/setup/students/alice/log', cookies: setupCookies })).json().lines;
    const text = lines.map((l) => l.replace(/^\S+ /, '')).join('\n');
    expect(text).toContain('is online');
    expect(text).toContain('[xrp] opened the project');
    expect(text).toContain('[xrp] saved to GitHub: "Drive forward"');
    expect(text).toContain('was signed out by an admin');
    expect((await admin.inject({ url: '/setup/students/..%2Fx/log', cookies: setupCookies })).statusCode).toBe(400);
  });

  it('signs someone out: saves their work, stops their sandbox, refuses their cookie, even after a restart', async () => {
    const cookies = cookieFor('alice', 1);
    await admin.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    await admin.inject({ method: 'PUT', url: '/api/workspaces/xrp/file', cookies, payload: { path: ROBOT, content: 'unsaved\n' } });

    const kick = (h = local) => admin.inject({ method: 'POST', url: '/setup/people/kick', cookies: setupCookies, headers: h, payload: { login: 'alice' } });
    expect((await kick({ ...local, origin: 'https://evil.example' })).statusCode).toBe(403);
    expect((await kick()).json()).toMatchObject({ ok: true, wasOn: true, saved: ['xrp'] });
    expect(ended).toEqual(['alice/xrp']);
    expect(git(path.join(tmp, 'github', 'student-alice.git'), 'log', '-1', '--format=%s', 'main')).toBe('Saved when a mentor signed you out');

    expect((await admin.inject({ url: '/api/me', cookies })).json()).toEqual({ user: null });
    expect((await admin.inject({ url: '/setup/people', cookies: setupCookies })).json().people).toEqual([]);

    await admin.close();
    admin = await build();
    expect((await admin.inject({ url: '/api/me', cookies })).json()).toEqual({ user: null });
    // Signing in again (a new cookie) works.
    await new Promise((r) => setTimeout(r, 5));
    expect((await admin.inject({ url: '/api/me', cookies: cookieFor('alice', 1) })).json().user).toMatchObject({ login: 'alice' });
  });
});

describe("the mentors' page", () => {
  const ws = (url: string, cookies: Record<string, string>, onMessage: (m: unknown) => void, onClose?: (code: number) => void) =>
    app.injectWS(
      url,
      { headers: { origin: 'https://frc190code.com', cookie: `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}` }, socket: { remoteAddress: '127.0.0.1' } } as never,
      {
        onInit: (w) => {
          w.on('message', (d) => onMessage(JSON.parse(String(d))));
          if (onClose) w.on('close', (c) => onClose(c));
        },
      },
    );
  const xrpLesson = () => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../training/templates/courses/xrp/course.json'), 'utf8')).lessons[0].id as string;

  afterEach(() => removedMentors.clear());

  it('is only for mentors: students, forged flags and people taken off the mentor team get 403', async () => {
    expect((await app.inject({ url: '/api/mentor/overview' })).statusCode).toBe(401);
    expect((await app.inject({ url: '/api/mentor/overview', cookies: cookieFor('alice', 1) })).statusCode).toBe(403);
    // A cookie saying "mentor" for someone GitHub says isn't on the team.
    expect((await app.inject({ url: '/api/mentor/overview', cookies: cookieFor('alice', 1, true) })).statusCode).toBe(403);
    expect((await app.inject({ url: '/api/mentor/students/alice/events', cookies: cookieFor('alice', 1) })).statusCode).toBe(403);
    expect((await app.inject({ url: '/api/mentor/students/alice/files?project=xrp', cookies: cookieFor('alice', 1) })).statusCode).toBe(403);
    expect((await app.inject({ url: '/api/mentor/lessons?course=xrp', cookies: cookieFor('alice', 1) })).statusCode).toBe(403);
    expect((await app.inject({ url: '/api/mentor/students', cookies: cookieFor('alice', 1) })).statusCode).toBe(403);
    expect((await app.inject({ url: '/api/mentor/overview', cookies: cookieFor('mentor-sam', 9, true) })).statusCode).toBe(200);
  });

  it("exports and deletes one student's activity, for mentors who type the login", async () => {
    const mentor = cookieFor('mentor-sam', 9, true);
    for (const login of ['alice', 'bob']) await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies: cookieFor(login, 1) });
    const logins = async () => (await app.inject({ url: '/api/mentor/overview', cookies: mentor })).json().students.map((s: { login: string }) => s.login);
    expect(await logins()).toEqual(expect.arrayContaining(['alice', 'bob']));

    const url = '/api/mentor/students/alice';
    expect((await app.inject({ url: `${url}/export`, cookies: cookieFor('alice', 1) })).statusCode).toBe(403);
    const copy = await app.inject({ url: `${url}/export`, cookies: mentor });
    expect(copy.headers['content-disposition']).toContain('activity-alice.json');
    expect(copy.json().events.length).toBeGreaterThan(0);

    const remove = (cookies: Record<string, string>, confirm?: string) => app.inject({ method: 'DELETE', url: `${url}/activity`, cookies, payload: { confirm } });
    expect((await remove(cookieFor('alice', 1), 'alice')).statusCode).toBe(403);
    expect((await remove(mentor)).statusCode).toBe(400);
    expect((await remove(mentor, 'bob')).statusCode).toBe(400);
    expect((await app.inject({ url: `${url}/events`, cookies: mentor })).json().events.length).toBeGreaterThan(0);
    expect((await remove(mentor, 'Alice')).json()).toEqual({ ok: true });
    expect((await app.inject({ url: `${url}/events`, cookies: mentor })).json().events).toEqual([]);
    expect((await app.inject({ url: `${url}/log`, cookies: mentor })).json().lines).toEqual([]);
    expect((await app.inject({ url: '/api/mentor/students/bob/events', cookies: mentor })).json().events.length).toBeGreaterThan(0);
  });

  it("records what a student does in the IDE and VS Code, and shows it to mentors", async () => {
    await app.ready();
    const cookies = cookieFor('alice', 1);
    const lesson = xrpLesson();
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    const sock = await ws('/api/workspaces/xrp/console', cookies, () => undefined);
    const now = new Date().toISOString();
    sock.send(
      JSON.stringify({
        type: 'activity',
        events: [
          { type: 'page', src: 'lesson', lesson, t: now, data: { path: '/x' } },
          { type: 'click', t: now, data: { label: 'Tools', x: 10, y: 20 } },
          { type: 'quiz', src: 'lesson', t: '2001-01-01T00:00:00Z', data: { correct: true } },
          { type: 'Bad Type!' },
          { type: 'copy', lesson: 'not-a-lesson', data: { text: 'x'.repeat(70 * 1024) } },
        ],
      }),
    );
    const mentor = cookieFor('mentor-sam', 9, true);
    const types = async () => (await app.inject({ url: '/api/mentor/students/alice/events', cookies: mentor })).json().events.map((e: { type: string }) => e.type);
    // The socket's batch lands first (its messages are handled as they arrive).
    await expect.poll(types).toContain('copy');
    const ask = (req: object) => (fakeSession as unknown as { onControl: (r: object) => Promise<unknown> }).onControl({ id: 1, ...req });
    await ask({ type: 'activity', events: [{ type: 'edit', data: { path: 'src/A.java', added: 2, snapshot: { path: 'src/A.java', content: 'class A {}' } } }] });
    // A build from the sandbox: it gets the lesson the student had open.
    (fakeRunner as unknown as { studentEvent: (...a: unknown[]) => void }).studentEvent('alice', 'xrp', 'build', { ok: false, diagnostics: [{ file: 'A.java', line: 1, severity: 'error', message: "';' expected" }] });

    let events: { type: string; src: string; lesson?: string; t: string; data?: Record<string, unknown> }[] = [];
    await expect
      .poll(async () => {
        events = (await app.inject({ url: '/api/mentor/students/alice/events', cookies: mentor })).json().events;
        return events.map((e) => `${e.src}:${e.type}`);
      })
      .toEqual(['server:build', 'editor:edit', 'ide:copy', 'lesson:quiz', 'ide:click', 'lesson:page', 'server:project-open', 'server:session', 'server:session']);
    expect(events[0].lesson).toBe(lesson);
    expect(events[1].data).toEqual({ path: 'src/A.java', added: 2, snapshotStored: true });
    expect(events[2].data).toEqual({ truncated: true });
    expect(events[2].lesson).toBe(lesson);
    // A clock far off is replaced with the server's time.
    expect(Date.parse(events[3].t)).toBeGreaterThan(Date.now() - 60_000);

    // The timeline asks for every type it shows at once.
    const every = Array.from({ length: 60 }, (_, i) => `type-number-${i}`).join(',');
    expect((await app.inject({ url: `/api/mentor/students/alice/events?type=${every}`, cookies: mentor })).statusCode).toBe(200);
    expect((await app.inject({ url: '/api/mentor/students/alice/events?type=build,quiz', cookies: mentor })).json().events.map((e: { type: string }) => e.type)).toEqual(['build', 'quiz']);
    expect((await app.inject({ url: '/api/mentor/students/alice/files?project=xrp', cookies: mentor })).json().files).toMatchObject([{ path: 'src/A.java', count: 1 }]);
    expect((await app.inject({ url: '/api/mentor/students/alice/files/history?project=xrp&path=src/A.java', cookies: mentor })).json().snapshots).toMatchObject([{ content: 'class A {}' }]);

    const overview = (await app.inject({ url: '/api/mentor/overview?tz=300', cookies: mentor })).json();
    const alice = overview.students.find((s: { login: string }) => s.login === 'alice');
    expect(alice).toMatchObject({ on: true, mentor: false, builds: { total: 1, failed: 1 }, current: { project: 'xrp', lesson }, courses: [{ id: 'xrp', passed: 0 }] });
    expect(alice.courses[0].lessons).toBeUndefined();

    const detail = (await app.inject({ url: '/api/mentor/students/alice', cookies: mentor })).json();
    expect(detail.courses[0].lessons[0]).toMatchObject({ id: lesson, builds: 1, failedBuilds: 1, topErrors: [{ message: "';' expected", count: 1 }] });
    expect(detail.grid).toHaveLength(28);
    expect(detail.snapshotProjects).toEqual(['xrp']);

    const across = (await app.inject({ url: '/api/mentor/lessons?course=xrp', cookies: mentor })).json();
    expect(across.lessons[0]).toMatchObject({ id: lesson, started: 1, current: ['alice'] });
    expect((await app.inject({ url: '/api/mentor/students/..%2Fx/events', cookies: mentor })).statusCode).toBe(400);
    sock.terminate();
  });

  it('shows passed lessons from the progress file in the working copy', async () => {
    const cookies = cookieFor('alice', 1);
    const lesson = xrpLesson();
    await app.inject({ method: 'POST', url: '/api/workspaces/xrp/open', cookies });
    const dir = path.join(tmp, 'workspaces', 'alice', 'xrp', 'xrp', '.frc190');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'progress.json'), JSON.stringify({ passed: { [lesson]: '2026-12-20T18:00:00.000Z' } }));
    const overview = (await app.inject({ url: '/api/mentor/overview', cookies: cookieFor('mentor-sam', 9, true) })).json();
    expect(overview.students.find((s: { login: string }) => s.login === 'alice').courses[0]).toMatchObject({ id: 'xrp', passed: 1, lastPassed: { lesson } });
  });

  it('streams events live to mentors only', async () => {
    await app.ready();
    const closed = await new Promise<number>((resolve) => void ws('/api/mentor/live', cookieFor('alice', 1), () => undefined, resolve));
    expect(closed).toBe(4403);
    const got: { login: string; event: { type: string } }[] = [];
    const sock = await ws('/api/mentor/live?login=alice', cookieFor('mentor-sam', 9, true), (m) => got.push(m as never));
    await new Promise((r) => setTimeout(r, 50));
    const studentEvent = (fakeRunner as unknown as { studentEvent: (...a: unknown[]) => void }).studentEvent;
    studentEvent('bob', 'xrp', 'build', { ok: true });
    studentEvent('alice', 'xrp', 'sim-start', {});
    await expect.poll(() => got.map((g) => `${g.login}:${g.event.type}`)).toEqual(['alice:sim-start']);
    sock.terminate();
  });
});
