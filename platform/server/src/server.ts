import crypto from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import WebSocket from 'ws';
import { z } from 'zod';
import type { Config } from './config.js';
import { loadCourses, loadRepos, loginOfRepo, snapshotBranch, studentRepoName, type Course } from './courses.js';
import { noreplyEmail, type GitHub } from './github.js';
import { codeServerRoutes } from './codeserver.js';
import type { ControlRequest } from './control.js';
import { markPassed, PROGRESS_PATH } from './lesson-tests.js';
import { PathError } from './paths.js';
import { Presence } from './presence.js';
import { loadProjects, loadTeamRepos, teamBranch, type Project } from './projects.js';
import { HALSIM_PATH, HALSIM_PORT, NT4_PORT, Runner, type RunnerEvent, type Session as RunnerSession } from './runner.js';
import fs from 'node:fs';
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, decodeSession, encodeSession, type Session } from './session.js';
import { setupRoutes, type SetupDeps, type SetupGuard } from './setup.js';
import { describeError, parseSource, updateAll, updateRepo, type UpdatePr, type UpdateRun } from './updates.js';
import { TemplateSource, type Snapshots } from './template-source.js';
import { readResetReport, resetEnvironmentsIfUpdated, type ResetReport } from './environments.js';
import { Workspace } from './workspace.js';
import { StudentLogs } from './student-log.js';
import { ActivityStore, type ActivityEvent, type ActivitySource } from './activity.js';
import { activityGrid, lessonsAcross, lessonTitle, parseProgress, summarize, type Progress } from './mentor.js';

declare module 'fastify' {
  interface FastifyRequest {
    user: Session | null;
  }
}

/** How often open workspaces are checked for edits made in VS Code (which writes files directly). */
const EDIT_POLL_MS = 5_000;
/** The tools the IDE page opens beside VS Code. */
const ToolId = z.enum(['ds', 'ascope', 'elastic', 'pathplanner', 'docs']);
/** What the IDE tour may ask VS Code to show (platform/vscode-extension `tour` events). */
const TourAction = z.enum(['start', 'end', 'explorer', 'search', 'scm', 'open', 'focusEditor', 'problems', 'output', 'terminal', 'closePanel', 'palette', 'closePalette', 'shortcuts']);
/** Mentor-team checks, the student repo list and progress files are reused for this long. */
const MENTOR_CACHE_MS = 5 * 60_000;
/** At most this many activity events in one batch from the IDE or VS Code. */
const ACTIVITY_BATCH_MAX = 500;
/** An event's data past this (as JSON) is dropped (snapshots are stored apart and don't count). */
const ACTIVITY_DATA_MAX = 64 * 1024;

/** The parts of GitHub the server uses; DevGitHub implements the same shape for local dev. */
export type GitHubLike = Pick<
  GitHub,
  | 'webhooks'
  | 'authedUrl'
  | 'userFromOAuthCode'
  | 'isOrgMember'
  | 'isMentor'
  | 'ensureStudentRepo'
  | 'ensureTeamBranch'
  | 'listStudentRepos'
  | 'readRepoFile'
  | 'updateHost'
>;

/**
 * `setup`: serve the setup page too (not in DEV_MODE). `localToken`: the secret the host's update
 * loop sends to the /api/local endpoints (index.ts writes it to <STATE_DIR>/local-token).
 */
export type Deps = {
  config: Config;
  github: GitHubLike;
  runner: Runner;
  setup?: SetupDeps;
  localToken?: string;
  /** Each student's own log (default: <WORKSPACES_DIR>/.logs/students). */
  studentLogs?: StudentLogs;
  /** Everything each student does, for the mentors' page (default: <WORKSPACES_DIR>/.logs/activity). */
  activity?: ActivityStore;
  /** Lesson snapshots from training-templates commits (default: a TemplateSource under STATE_DIR). */
  snapshots?: Snapshots;
};

/**
 * Logs are JSON lines on stdout, which the service writes to one log with everything else (Linux:
 * /var/log/frc190-training/server.log and the journal; Windows: logs\server.log). Times are ISO
 * (UTC) so the file reads without a converter.
 */
const newApp = () =>
  Fastify({
    logger: { level: 'info', timestamp: () => `,"time":"${new Date().toISOString()}"` },
    trustProxy: true,
    bodyLimit: 2 * 1024 * 1024,
  });

/** This server image's build number (CI sets FRC190_SERVER_VERSION), or "dev". */
function serverVersion(): string {
  return process.env.FRC190_SERVER_VERSION || 'dev';
}

/**
 * Before GitHub is set up: only the setup page and /healthz. Everything else answers 503, so the
 * site's IDE shows "not set up yet" instead of failing in odd ways.
 */
export async function buildSetupServer(setup: SetupDeps) {
  const app = newApp();
  await app.register(cookie);
  await setupRoutes(app, setup);
  app.get('/healthz', async () => ({ ok: true, setup: 'needed', instance: setup.instance, version: serverVersion() }));
  app.setNotFoundHandler((req, reply) =>
    req.url.startsWith('/setup')
      ? reply.code(404).send()
      : reply.code(503).send({ error: 'The training server is not set up yet (open the FRC 190 Training Server app → Setup).' }),
  );
  return app;
}

export async function buildServer({ config, github, runner, setup, localToken, studentLogs: givenLogs, activity: givenActivity, snapshots: givenSnapshots }: Deps) {
  const app = newApp();
  /**
   * What each student did (the app's People page): their sessions from Presence, their sandbox's
   * builds, checks, sims and starts/stops from the Runner, and their saves from here.
   */
  const studentLogs =
    givenLogs ??
    new StudentLogs(path.join(config.WORKSPACES_DIR, '.logs', 'students'), undefined, undefined, (err) =>
      app.log.warn({ err: String(err) }, "couldn't write a student's log"),
    );
  runner.studentLog = (login, project, text, details) => studentLogs.write(login, project, text, details);
  /** Every student's activity, for mentors (activity.ts, mentor.ts). */
  const activity =
    givenActivity ??
    new ActivityStore(path.join(config.WORKSPACES_DIR, '.logs', 'activity'), {
      retentionDays: config.ACTIVITY_RETENTION_DAYS,
      onError: (err) => app.log.warn({ err: String(err) }, "couldn't write a student's activity"),
    });
  /** The lesson each student has open, per `<login>/<project>`: stamped on the events that don't say. */
  const lessonNow = new Map<string, string>();
  /** Records an activity event, with the lesson the student has open in that project. */
  function record(login: string, project: string | undefined, src: ActivitySource, type: string, data?: Record<string, unknown>, extra: { t?: string; lesson?: string } = {}): void {
    const key = project ? workspaceKey(login, project) : undefined;
    if (key && extra.lesson) lessonNow.set(key, extra.lesson);
    activity.record(login, { t: extra.t, src, type, project, lesson: extra.lesson ?? (key ? lessonNow.get(key) : undefined), data });
    if (src === 'server' && project) progressCache.delete(`${login.toLowerCase()}/${project}`);
  }
  runner.studentEvent = (login, project, type, data) => {
    // A check is for the lesson it names, which is the one the student is on.
    record(login, project, 'server', type, data, type === 'check' && typeof data?.lesson === 'string' ? { lesson: data.lesson } : {});
  };
  /** Progress files read for the mentors' page, per `<login>/<course>`, for a few minutes. */
  const progressCache = new Map<string, { at: number; progress: Progress }>();

  /**
   * A batch of events from the IDE page or VS Code. Each is `{ type, t?, lesson?, src?, data? }`;
   * a `data.snapshot` (`{ path, content }`, from VS Code) goes to the snapshot store instead.
   * Times more than ten minutes off are replaced with now (a wrong clock on a school laptop).
   */
  function takeActivity(login: string, project: string, from: 'ide' | 'editor', raw: unknown): void {
    if (!Array.isArray(raw)) return;
    const now = Date.now();
    const lessons = (() => {
      const p = projects.get(project);
      return p?.kind === 'course' ? new Set(p.course.lessons.map((l) => l.id)) : new Set<string>();
    })();
    for (const item of raw.slice(0, ACTIVITY_BATCH_MAX)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as { type?: unknown; t?: unknown; lesson?: unknown; src?: unknown; data?: unknown };
      if (typeof e.type !== 'string' || !/^[a-z][a-z-]{0,39}$/.test(e.type)) continue;
      const src: ActivitySource = from === 'ide' && e.src === 'lesson' ? 'lesson' : from;
      const at = typeof e.t === 'string' ? Date.parse(e.t) : NaN;
      const t = Number.isFinite(at) && Math.abs(at - now) < 10 * 60_000 ? new Date(at).toISOString() : new Date(now).toISOString();
      const lesson = typeof e.lesson === 'string' && lessons.has(e.lesson) ? e.lesson : undefined;
      let data = e.data && typeof e.data === 'object' && !Array.isArray(e.data) ? { ...(e.data as Record<string, unknown>) } : undefined;
      const snap = data?.snapshot as { path?: unknown; content?: unknown } | undefined;
      if (data && snap) {
        delete data.snapshot;
        if (from === 'editor' && typeof snap.path === 'string' && typeof snap.content === 'string') {
          data.snapshotStored = activity.snapshot(login, project, snap.path, snap.content, t);
        }
      }
      if (data && JSON.stringify(data).length > ACTIVITY_DATA_MAX) data = { truncated: true };
      record(login, project, src, e.type, data, { t, lesson });
    }
  }

  /** Mentor-team membership, checked again after MENTOR_CACHE_MS (per login). */
  const mentorChecks = new Map<string, { at: number; ok: boolean }>();
  async function stillMentor(login: string): Promise<boolean> {
    const key = login.toLowerCase();
    const hit = mentorChecks.get(key);
    if (hit && Date.now() - hit.at < MENTOR_CACHE_MS) return hit.ok;
    let ok: boolean;
    try {
      ok = await github.isMentor(login);
    } catch {
      // GitHub unreachable: keep the last answer rather than locking mentors out.
      ok = hit?.ok ?? false;
    }
    mentorChecks.set(key, { at: Date.now(), ok });
    return ok;
  }

  // Old events and snapshots go after ACTIVITY_RETENTION_DAYS: checked a minute after start, then daily.
  const pruneSoon = setTimeout(() => void activity.prune().catch((err) => app.log.warn({ err: String(err) }, 'activity prune failed')), 60_000);
  const pruneDaily = setInterval(() => void activity.prune().catch((err) => app.log.warn({ err: String(err) }, 'activity prune failed')), 86_400_000);
  pruneSoon.unref();
  pruneDaily.unref();
  const courses = loadCourses(config.TRAINING_DIR);
  const teamRepos = loadTeamRepos(config.TRAINING_DIR);
  const projects = loadProjects(config.TRAINING_DIR, courses, teamRepos);
  const workspaces = new Map<string, Workspace>();
  /** Open workspaces per GitHub repo (lowercase full name). A team repo has one per student. */
  const repoToWorkspaces = new Map<string, Set<Workspace>>();
  /** The generated repos (training-templates repos.json): the template, solutions, and student repo prefix. */
  const repos = loadRepos(config.TRAINING_DIR);
  /** Lesson snapshots computed from training-templates commits, for update PRs (template-source.ts). */
  const snapshots: Snapshots =
    givenSnapshots ?? new TemplateSource({ dir: path.join(config.STATE_DIR, 'training-templates'), url: () => github.authedUrl(repos.source) });
  /**
   * After a server update (a new server build or runner image), every student environment starts
   * over from GitHub (environments.ts): unsaved work is pushed to rescue/<time> first. Not for dev
   * builds (no FRC190_SERVER_VERSION) or tests.
   */
  let environmentReset: ResetReport | undefined;
  if (serverVersion() !== 'dev' && !config.DEV_MODE) {
    const image = config.RUNNER_MODE === 'local' ? 'local' : ((await runner.newestImage().catch(() => undefined)) ?? 'unknown');
    environmentReset = await resetEnvironmentsIfUpdated({
      workspacesDir: config.WORKSPACES_DIR,
      version: `server ${serverVersion()} ${process.env.FRC190_SERVER_SHA || ''} runner ${image}`.replace(/\s+/g, ' '),
      authedUrl: (repo) => github.authedUrl(repo),
      home: (login, project) => {
        const p = projects.get(project);
        if (!p) return undefined;
        return p.kind === 'course'
          ? { repo: `${config.GITHUB_ORG}/${studentRepoName(repos, login)}`, branch: 'main', folder: p.course.folder }
          : { repo: p.team.repo, branch: teamBranch(teamRepos, login) };
      },
      log: (msg, data) => app.log.info(data ?? {}, msg),
    }).catch((err) => {
      app.log.error({ err: redactSecrets(String(err)) }, "couldn't reset the student environments after the update");
      return undefined;
    });
  }
  /** Open update PR per student repo name (lowercase), shown in the IDE. */
  const pendingUpdates = new Map<string, UpdatePr>();
  /** The last update run (every repo, or the ones the check found moved), for mentors. */
  let lastUpdateRun: UpdateRun | undefined;
  /** What the IDE gets about a waiting update PR. */
  const updateInfo = (u: UpdatePr | undefined) => u && { url: u.url, title: u.title, kind: 'courses' as const };

  /** The course projects a student has open (each course is a folder in their one repo). */
  const openCourses = (login: string) =>
    [...workspaces.keys()].filter((k) => k.startsWith(`${login.toLowerCase()}/`)).map((k) => k.slice(login.length + 1)).filter((id) => courses.has(id));

  async function refreshPendingUpdate(repoName: string): Promise<void> {
    try {
      const prs = await (await github.updateHost()).listUpdatePrs(repoName);
      const key = repoName.toLowerCase();
      const before = pendingUpdates.get(key)?.url;
      if (prs[0]) pendingUpdates.set(key, prs[0]);
      else pendingUpdates.delete(key);
      // The IDE reads this through /status, which it may have asked for before this lookup ended
      // (the lookup runs in the background on open) or before the PR existed: tell an open IDE to
      // ask again. Any 'git' event makes it re-fetch /status.
      const login = loginOfRepo(repos, key);
      if (login && pendingUpdates.get(key)?.url !== before) {
        for (const course of openCourses(login)) {
          broadcast(login, course, { type: 'git', event: 'toolchain-update' });
          toEditor(login, course, { type: 'toolchainUpdate', update: updateInfo(pendingUpdates.get(key)) });
        }
      }
    } catch (err) {
      app.log.warn({ err: redactSecrets(String(err)) }, `update lookup failed for ${repoName}`);
    }
  }

  /** The training-templates commit the template was last published from (its course folders' source.json). */
  async function publishedCommit(): Promise<string | undefined> {
    const host = await github.updateHost();
    const tree = await host.readMain(repos.template);
    const file = [...tree.keys()].find((k) => /^[^/]+\/\.frc190\/source\.json$/.test(k));
    if (!file) return undefined;
    return parseSource((await host.readBlob(repos.template, tree.get(file)!.sha)).toString('utf8'))?.commit;
  }

  /** One update run at a time (two runs on one repo would open two PRs). */
  let updateQueue: Promise<unknown> = Promise.resolve();
  /** Opens update PRs on every student repo (or `only` these) that's behind the published template. */
  function runUpdates(o: { dryRun?: boolean; only?: string[] } = {}): Promise<UpdateRun> {
    const next = updateQueue.then(async () => {
      const latest = await publishedCommit();
      const run: UpdateRun = latest
        ? await updateAll(await github.updateHost(), snapshots, repos.studentPrefix, latest, { dryRun: o.dryRun, only: o.only })
        : { at: new Date().toISOString(), note: `${repos.template} has no published courses yet (has CI published the template?)`, results: [] };
      if (!o.dryRun) {
        lastUpdateRun = run;
        for (const r of run.results) if (r.status !== 'error') void refreshPendingUpdate(r.repo);
      }
      const counts = run.results.reduce<Record<string, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
      if (run.results.length || run.note) app.log.info({ commit: run.commit?.slice(0, 12), counts, note: run.note, dryRun: o.dryRun, only: o.only?.length }, 'update PRs');
      for (const r of run.results) if (r.status === 'error') app.log.warn({ repo: r.repo, error: redactSecrets(r.error ?? '') }, 'update PR failed');
      return run;
    });
    updateQueue = next.catch(() => undefined);
    return next;
  }

  await app.register(cookie);
  // methods: @fastify/cors only allows GET/HEAD/POST by default, which blocked the IDE's file saves
  // (PUT) and deletes cross-origin (site and API are on different hosts).
  await app.register(cors, { origin: config.SITE_ORIGIN, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'] });
  await app.register(websocket);

  const setupGuard: SetupGuard | undefined = setup ? await setupRoutes(app, setup) : undefined;

  /** Who is on now; sign-ins, sign-outs and kicks are logged with the rest of the server's log. */
  const presence = new Presence(app.log, setup ? path.join(setup.store.dir, 'signed-out.json') : undefined);
  presence.onPersonLog = (login, text, project) => {
    studentLogs.write(login, project, text);
    record(login, project, 'server', 'session', { text });
  };

  app.decorateRequest('user', null);
  app.addHook('onRequest', async (req) => {
    const s = decodeSession(req.cookies[SESSION_COOKIE], config.SESSION_SECRET);
    // Signed out by an admin since this cookie was made: treat as not signed in.
    req.user = s && presence.valid(s) ? s : null;
    if (req.user) presence.seen(req.user, req.ip, /^\/api\/workspaces\/([a-z0-9-]+)\//.exec(req.url)?.[1]);
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof PathError) return reply.code(err.status).send({ error: err.message });
    if (err instanceof z.ZodError) return reply.code(400).send({ error: 'bad request', issues: err.issues });
    // Fastify's own 4xx errors (bad media type, body too large, ...) are the client's to see.
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) return reply.code(status).send({ error: (err as Error).message });
    app.log.error(err);
    // The reason goes to the browser too: the server is often on another computer than the one
    // whose IDE shows the error, and "internal error" alone leaves nobody anything to go on.
    return reply.code(500).send({ error: `internal error: ${redactSecrets((err as Error).message ?? String(err))}` });
  });

  const requireUser = (req: FastifyRequest, reply: FastifyReply): Session | undefined => {
    if (!req.user) {
      reply.code(401).send({ error: 'not signed in' });
      return undefined;
    }
    return req.user;
  };

  const getCourse = (id: string): Course => {
    const c = courses.get(id);
    if (!c) throw new PathError(`unknown course ${id}`, 404);
    return c;
  };

  const getProject = (id: string): Project => {
    const p = projects.get(id);
    if (!p) throw new PathError(`unknown project ${id}`, 404);
    return p;
  };

  /** The GitHub repo (owner/name) a student's workspace for this project lives in. */
  const repoOf = (project: Project, login: string): string =>
    project.kind === 'course' ? `${config.GITHUB_ORG}/${studentRepoName(repos, login)}` : project.team.repo;

  const workspaceKey = (login: string, course: string) => `${login.toLowerCase()}/${course}`;

  const workspaceRoot = (login: string, projectId: string) => path.join(config.WORKSPACES_DIR, login.toLowerCase(), projectId);

  /**
   * Gets (creating on first use) the student's repo, working copy, and runner container. A course
   * gets the student's own repo made from its template; a team repo gets the student's own branch.
   */
  async function openWorkspace(user: Session, project: Project): Promise<Workspace> {
    const key = workspaceKey(user.login, project.id);
    let ws = workspaces.get(key);
    if (!ws) {
      const team = project.kind === 'team';
      const branch = team ? teamBranch(teamRepos, user.login) : 'main';
      const repo = team
        ? await github.ensureTeamBranch(project.team.repo, branch)
        : await github.ensureStudentRepo(repos.template, studentRepoName(repos, user.login), user);
      ws = new Workspace({
        root: workspaceRoot(user.login, project.id),
        // A course is a folder in the student's one repo: this working copy checks out only it.
        folder: team ? undefined : project.course.folder,
        remoteUrl: () => github.authedUrl(repo),
        author: { name: user.name || user.login, email: noreplyEmail({ id: user.id, login: user.login, name: user.name }) },
        branch,
        policy: project.policy,
        // Conflict side branches can't live under students/<login>/ (that's a branch already).
        parkPrefix: team ? `web-autosave/${user.login.toLowerCase()}/` : `web-autosave/${project.id}/`,
        autosaveMs: config.AUTOSAVE_COMMIT_SECONDS * 1000,
        onEvent: (e) => {
          gitLog(user.login, project.id, e);
          broadcast(user.login, project.id, { type: 'git', event: e.type, detail: e.detail });
          toEditor(user.login, project.id, e.type === 'conflict' ? { type: 'conflict', branch: e.detail } : { type: 'git', event: e.type, detail: e.detail });
        },
      });
      workspaces.set(key, ws);
      const set = repoToWorkspaces.get(repo.toLowerCase()) ?? new Set();
      set.add(ws);
      repoToWorkspaces.set(repo.toLowerCase(), set);
    }
    await ws.open();
    if (project.kind === 'course') void refreshPendingUpdate(studentRepoName(repos, user.login));
    return ws;
  }

  /** A workspace's saves, pulls and conflicts, in the student's log. */
  function gitLog(login: string, project: string, e: { type: string; detail?: string; stats?: unknown }): void {
    if (e.type === 'committed') record(login, project, 'server', 'commit', { message: e.detail, auto: (e.detail ?? '').startsWith('Autosave'), stats: e.stats });
    else if (e.type === 'pulled') record(login, project, 'server', 'pull');
    else if (e.type === 'conflict') record(login, project, 'server', 'conflict', { branch: e.detail });
    else if (e.type === 'error') record(login, project, 'server', 'save-error', { error: redactSecrets(e.detail ?? '') });
    if (e.type === 'committed') {
      const msg = e.detail ?? '';
      studentLogs.write(login, project, msg.startsWith('Autosave') ? `autosaved to GitHub (${msg.replace(/^Autosave:?\s*/, '') || 'edits'})` : `saved to GitHub: "${msg}"`);
    } else if (e.type === 'pulled') studentLogs.write(login, project, 'pulled commits pushed from another computer');
    else if (e.type === 'conflict')
      studentLogs.write(login, project, `their edits conflicted with a push from another computer: saved on branch ${e.detail ?? '?'}`);
    else if (e.type === 'error') studentLogs.write(login, project, `couldn't save to GitHub: ${redactSecrets(e.detail ?? '')}`);
  }

  // ---- console channel: build output, sim status, git events -------------------------------

  const consoles = new Map<string, Set<WebSocket>>();
  function broadcast(login: string, course: string, msg: unknown): void {
    const data = JSON.stringify(msg);
    for (const sock of consoles.get(workspaceKey(login, course)) ?? []) {
      if (sock.readyState === WebSocket.OPEN) sock.send(data);
    }
  }
  /** Sends an event to the student's VS Code (the IDE extension), if it's connected. */
  function toEditor(login: string, project: string, msg: object): void {
    runner.get(login, project)?.control.send(msg);
  }

  const wiredSessions = new WeakSet<object>();
  async function runnerFor(user: Session, project: Project, ws: Workspace) {
    const s = await runner.session(
      user.login,
      project.id,
      ws.dir,
      { mainClass: project.mainClass, simTask: project.simTask, java: project.java, policy: project.policy },
      // Next to the working copy, not in it (a course folder sits inside its clone).
      path.join(config.WORKSPACES_DIR, user.login.toLowerCase(), '.vscode-data', project.id),
    );
    if (!wiredSessions.has(s)) {
      wiredSessions.add(s);
      s.on('event', (e: RunnerEvent) => broadcast(user.login, project.id, e));
      s.helloInfo = () => editorHello(user, project, s);
      s.onControl = (req) => editorRequest(user, project, s, req);
    }
    return s;
  }

  /** What the IDE extension needs to know when it connects. */
  async function editorHello(user: Session, project: Project, s: RunnerSession) {
    const w = workspaces.get(workspaceKey(user.login, project.id));
    const tree = w ? await w.tree().catch(() => []) : [];
    const update = project.kind === 'course' ? pendingUpdates.get(studentRepoName(repos, user.login).toLowerCase()) : undefined;
    return {
      project: { id: project.id, kind: project.kind, title: project.title, repo: repoOf(project, user.login), branch: w?.branch ?? 'main', runtime: project.runtime, mainClass: project.mainClass },
      lessons: project.kind === 'course' ? project.course.lessons.map((l) => ({ id: l.id, title: lessonTitle(l.id), blocks: l.blocks })) : [],
      simRunning: s.simRunning,
      hasPaths: tree.some((e) => e.path.startsWith('src/main/deploy/pathplanner/')),
      toolchainUpdate: updateInfo(update),
      conflictBranch: w ? (await w.status().catch(() => undefined))?.conflictBranch : undefined,
      versions: await versionLines(),
    };
  }

  /** What the server runs, one line per part (the IDE's remote indicator tooltip). */
  async function versionLines(): Promise<string[]> {
    const labels = await runner.imageLabels().catch(() => ({}) as Record<string, string>);
    const platform = process.env.FRC190_PLATFORM_VERSION;
    return [
      `Server ${serverVersion()}`,
      `Sandbox ${labels['org.opencontainers.image.version'] || '?'}${labels['frc190.wpilib'] ? `, WPILib ${labels['frc190.wpilib']}` : ''}`,
      ...(platform ? [`App ${platform}${process.env.FRC190_PLATFORM ? ` (${process.env.FRC190_PLATFORM})` : ''}`] : []),
    ];
  }

  /**
   * Check my lesson (from VS Code or the lesson pane): runs that lesson's tests in the sandbox's build
   * queue. When they all pass, the lesson goes into .frc190/progress.json, committed with the student's
   * work, and every open IDE hears about it.
   */
  async function checkLesson(user: Session, project: Project & { kind: 'course' }, w: Workspace, s: RunnerSession, lessonArg: unknown) {
    const lesson = z.string().max(200).parse(lessonArg);
    if (!project.course.lessons.some((l) => l.id === lesson)) throw new PathError('That lesson is not part of this project.', 404);
    await w.commit().catch(() => undefined);
    const result = await s.checkLesson(lesson);
    if (result.ok) {
      await w.writeServerFile(PROGRESS_PATH, markPassed(await w.readServerFile(PROGRESS_PATH), lesson, new Date().toISOString()));
      await w.commit(`Check my lesson: ${lesson} passed`).catch(() => undefined);
      broadcast(user.login, project.id, { type: 'ui', action: 'progress', passed: lesson });
    }
    return result;
  }

  /** The lessons whose check passed, from .frc190/progress.json. */
  async function lessonProgress(w: Workspace): Promise<{ passed: string[] }> {
    try {
      return { passed: Object.keys(JSON.parse((await w.readServerFile(PROGRESS_PATH)) ?? '{}').passed ?? {}) };
    } catch {
      return { passed: [] };
    }
  }

  /** A request from the IDE extension (control.ts): the student pressed something in VS Code. */
  async function editorRequest(user: Session, project: Project, s: RunnerSession, req: ControlRequest): Promise<unknown> {
    const w = workspaces.get(workspaceKey(user.login, project.id));
    if (!w) throw new Error('This project was closed on the server. Reload the page to open it again.');
    const ui = (msg: object) => broadcast(user.login, project.id, { type: 'ui', ...msg });
    switch (req.type) {
      case 'build':
        await w.commit().catch(() => undefined); // "on Run": save first
        return s.build();
      case 'activity':
        // What the student did in VS Code (the extension batches it): see mentor.ts for the types.
        takeActivity(user.login, project.id, 'editor', req.events);
        return { ok: true };
      case 'simulate':
        if (project.runtime === 'java') throw new Error('This project is a plain Java program, not a robot: press Run (F5) to run it in a terminal.');
        await w.commit().catch(() => undefined);
        return s.startSim({ debug: req.debug === true });
      case 'stopSim':
        await s.stopSim();
        return { ok: true };
      case 'checkLesson':
        if (project.kind !== 'course') throw new Error('Only training projects have lessons to check.');
        return checkLesson(user, project, w, s, req.lesson);
      case 'progress':
        return lessonProgress(w);
      case 'openTool':
        ui({ action: 'openTool', tool: ToolId.parse(req.tool), auto: req.auto === true });
        return { ok: true };
      case 'docs':
        ui({ action: 'docs', query: z.string().max(200).catch('').parse(req.query) });
        return { ok: true };
      case 'tourEvent':
        // What the student did in VS Code during the IDE tour (opened a file, typed, ran): the tour waits for it.
        ui({ action: 'tourEvent', event: z.string().max(300).parse(req.event) });
        return { ok: true };
      case 'lesson': {
        // "Open lesson" above a TODO, or the Show Lesson command (no id: whatever the pane showed last).
        const lesson = z.string().max(200).optional().parse(req.lesson || undefined);
        if (lesson && !(project.kind === 'course' && project.course.lessons.some((l) => l.id === lesson))) throw new Error('That lesson is not part of this project.');
        ui({ action: 'lesson', lesson });
        return { ok: true };
      }
      case 'navigate':
        ui({ action: 'navigate', to: z.enum(['welcome', 'back']).parse(req.to) });
        return { ok: true };
      case 'checkpoint':
        return w.commit(z.string().max(200).optional().parse(req.message || undefined));
      case 'resetFile': {
        if (project.kind !== 'course') throw new Error('Only training projects have lessons to reset to.');
        const { path: rel, lesson } = z.object({ path: z.string(), lesson: z.string() }).parse(req);
        if (!project.course.lessons.some((l) => l.id === lesson)) throw new Error('unknown lesson');
        try {
          await w.resetFile(rel, await github.authedUrl(repos.template), snapshotBranch(project.course, lesson));
          studentLogs.write(user.login, project.id, `reset ${rel} to the start of lesson ${lesson}`);
          record(user.login, project.id, 'server', 'reset-file', { path: rel, lesson });
        } catch (err) {
          if (err instanceof PathError) throw err;
          throw new Error(`${rel} doesn't exist at the start of that lesson.`);
        }
        return { ok: true };
      }
      case 'applyToolchainUpdate':
        return applyToolchainUpdate(user, project, w);
      case 'dismissConflict':
        w.clearConflict();
        return { ok: true };
      default:
        throw new Error(`unknown request ${req.type}`);
    }
  }

  /**
   * Merges the student's waiting update PR (after saving their edits) and pulls it in. It's worked
   * out again first: the student may have edited one of its files since it opened.
   */
  async function applyToolchainUpdate(user: Session, project: Project, w: Workspace): Promise<{ ok: true }> {
    if (project.kind !== 'course') throw new PathError('not a training course', 404);
    const name = studentRepoName(repos, user.login);
    const pr = pendingUpdates.get(name.toLowerCase());
    if (!pr) throw new PathError('no update waiting', 404);
    // Save first (every open course of this repo), so the student's latest edits are on main before
    // the merge; the push webhook then pulls the merge into the workspaces (and sync() is called
    // here too, for no-webhook setups).
    for (const id of openCourses(user.login)) await workspaces.get(workspaceKey(user.login, id))?.commit().catch(() => undefined);
    const host = await github.updateHost();
    try {
      const latest = await publishedCommit();
      if (!latest) throw new Error(`${repos.template} has no published courses`);
      const r = await updateRepo(host, snapshots, name, latest, { replace: true });
      if (r.status === 'error') throw new Error(r.error);
      // undefined: nothing left to bring over (the old PR was closed)
      if (r.opened) await host.mergeUpdatePr(name, r.opened);
    } catch (err) {
      throw Object.assign(new Error(describeError(err)), { statusCode: 502 });
    }
    pendingUpdates.delete(name.toLowerCase());
    studentLogs.write(user.login, project.id, 'applied the course update');
    record(user.login, project.id, 'server', 'update-applied', { kind: 'courses', url: pr.url });
    for (const id of openCourses(user.login)) await workspaces.get(workspaceKey(user.login, id))?.sync().catch(() => undefined);
    await refreshPendingUpdate(name);
    if (!pendingUpdates.has(name.toLowerCase())) for (const id of openCourses(user.login)) toEditor(user.login, id, { type: 'toolchainUpdate' });
    return { ok: true };
  }

  // ---- auth ----------------------------------------------------------------------------------

  app.get('/auth/login', async (req, reply) => {
    const { returnTo } = z.object({ returnTo: z.string().optional() }).parse(req.query);
    if (config.DEV_MODE) {
      return reply.redirect(`/auth/dev-login?login=student&returnTo=${encodeURIComponent(returnTo ?? '/ide')}`);
    }
    const state = Buffer.from(JSON.stringify({ r: returnTo ?? '/ide', n: Math.random() })).toString('base64url');
    reply.setCookie('frc190_oauth_state', state, { httpOnly: true, secure: true, sameSite: 'lax', path: '/auth', maxAge: 600 });
    const url = new URL('https://github.com/login/oauth/authorize');
    url.searchParams.set('client_id', config.GITHUB_CLIENT_ID ?? '');
    url.searchParams.set('redirect_uri', `${config.API_ORIGIN}/auth/callback`);
    url.searchParams.set('state', state);
    return reply.redirect(url.toString());
  });

  app.get('/auth/callback', async (req, reply) => {
    const { code, state } = z.object({ code: z.string(), state: z.string() }).parse(req.query);
    if (state !== req.cookies.frc190_oauth_state) return reply.code(400).send('Login expired, try again.');
    const returnTo = (JSON.parse(Buffer.from(state, 'base64url').toString()) as { r: string }).r;
    const user = await github.userFromOAuthCode(code);
    const site = new URL(config.SITE_ORIGIN);
    // Only redirect back to our own site.
    const target = new URL(returnTo.startsWith('/') ? returnTo : '/ide', site);
    if (!(await github.isOrgMember(user.login))) {
      presence.refused(user.login, req.ip);
      target.pathname = '/ide';
      target.search = '?error=not-a-member';
      return reply.redirect(target.toString());
    }
    // The People tab and commit authors show the profile's Name: without one, mentors can't tell
    // who someone is. Checked on every sign-in (the name is read fresh each time).
    if (!user.name?.trim()) {
      presence.refused(user.login, req.ip, 'has no name on their GitHub profile');
      target.pathname = '/ide';
      target.search = '?error=no-name';
      return reply.redirect(target.toString());
    }
    const mentor = await github.isMentor(user.login);
    presence.signedIn({ login: user.login, mentor }, req.ip);
    mentorChecks.set(user.login.toLowerCase(), { at: Date.now(), ok: mentor });
    record(user.login, undefined, 'server', 'signed-in', { name: user.name.trim(), mentor, ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300) });
    reply.setCookie(
      SESSION_COOKIE,
      encodeSession({ id: user.id, login: user.login, name: user.name.trim(), mentor }, config.SESSION_SECRET),
      { httpOnly: true, secure: true, sameSite: 'lax', path: '/', domain: config.COOKIE_DOMAIN, maxAge: SESSION_MAX_AGE_SECONDS },
    );
    return reply.redirect(target.toString());
  });

  if (config.DEV_MODE) {
    app.log.warn('DEV_MODE: GitHub is faked and /auth/dev-login is enabled. Never expose this server.');
    app.get('/auth/dev-login', async (req, reply) => {
      const { login, returnTo } = z.object({ login: z.string().regex(/^[\w-]+$/), returnTo: z.string().optional() }).parse(req.query);
      reply.setCookie(
        SESSION_COOKIE,
        encodeSession({ id: 1000 + login.length, login, name: login, mentor: login.startsWith('mentor') }, config.SESSION_SECRET),
        { httpOnly: true, sameSite: 'lax', path: '/', maxAge: SESSION_MAX_AGE_SECONDS },
      );
      return reply.redirect(new URL(returnTo?.startsWith('/') ? returnTo : '/ide', config.SITE_ORIGIN).toString());
    });
  }

  app.post('/auth/logout', async (req, reply) => {
    if (req.user) {
      presence.signedOff(req.user);
      record(req.user.login, undefined, 'server', 'signed-out', { ip: req.ip });
    }
    reply.clearCookie(SESSION_COOKIE, { path: '/', domain: config.COOKIE_DOMAIN });
    return { ok: true };
  });

  app.get('/api/me', async (req) => ({ user: req.user }));

  app.get('/api/courses', async () =>
    [...courses.values()].map((c) => ({ id: c.id, title: c.title, lessons: c.lessons, runtime: projects.get(c.id)?.runtime ?? 'robot', mainClass: projects.get(c.id)?.mainClass })),
  );

  /**
   * Everything the IDE can open (File → Open Recent / Open Folder): the training tracks and the
   * team's robot repos. `opened` = this student already has a working copy of it on the server.
   */
  app.get('/api/projects', async (req) => {
    const login = req.user?.login;
    return [...projects.values()].map((p) => ({
      id: p.id,
      kind: p.kind,
      title: p.title,
      description: p.kind === 'team' ? p.team.description : undefined,
      repo: p.kind === 'team' ? p.team.repo : undefined,
      branch: p.kind === 'team' && login ? teamBranch(teamRepos, login) : undefined,
      lessons: p.kind === 'course' ? p.course.lessons.length : undefined,
      opened: login ? fs.existsSync(path.join(workspaceRoot(login, p.id), '.git')) : false,
    }));
  });

  // ---- workspace -----------------------------------------------------------------------------

  const CourseParams = z.object({ course: z.string().regex(/^[a-z0-9-]+$/) });

  app.post('/api/workspaces/:course/open', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    const project = getProject(CourseParams.parse(req.params).course);
    // A lesson link names the file to start on: VS Code opens it once it's connected.
    const { file, line } = z.object({ file: z.string().max(512).optional(), line: z.number().int().positive().optional() }).parse(req.body ?? {});
    const ws = await openWorkspace(user, project);
    const s = await runnerFor(user, project, ws);
    const tree = await ws.tree();
    record(user.login, project.id, 'server', 'project-open', { file, ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300) });
    if (file && tree.some((e) => e.path === file)) s.control.openFile(file, line);
    return {
      repo: repoOf(project, user.login),
      branch: ws.branch,
      kind: project.kind,
      title: project.title,
      editor: s.editorAvailable ? `/vscode/${project.id}/?folder=${encodeURIComponent(s.editorFolder)}` : undefined,
      tree,
      status: await ws.status(),
    };
  });

  const ws = async (req: FastifyRequest, reply: FastifyReply) => {
    const user = requireUser(req, reply);
    if (!user) return undefined;
    const project = getProject(CourseParams.parse(req.params).course);
    const w = workspaces.get(workspaceKey(user.login, project.id));
    if (!w) {
      reply.code(409).send({ error: 'workspace not open' });
      return undefined;
    }
    runner.get(user.login, project.id)?.touch();
    /** The course, for lesson-only endpoints (404 for a team repo). */
    const course = (): Course => {
      if (project.kind !== 'course') throw new PathError('not a training course', 404);
      return project.course;
    };
    return { user, project, course, w };
  };

  // "Show in my code" on a lesson page: opens the file in the student's VS Code, at `find` (the
  // lesson's TODO) if it's still there.
  app.post('/api/workspaces/:course/show', async (req, reply) => {
    const r = await ws(req, reply);
    if (!r) return;
    const { file, find } = z.object({ file: z.string().max(512), find: z.string().max(200).optional() }).parse(req.body);
    const s = runner.get(r.user.login, r.project.id);
    if (!s || !(await r.w.tree()).some((e) => e.path === file)) return reply.code(404).send({ error: `${file} isn't in this project` });
    s.control.openFile(file, undefined, find);
    return { ok: true };
  });

  /**
   * The IDE tour (src/components/training/ide/Tour.tsx) asks VS Code to show the part a step is about:
   * the Explorer, a file, the Problems panel, the terminal, the command palette, ... The extension
   * answers what the student then does as `tourEvent` requests (editorRequest below).
   */
  app.post('/api/workspaces/:course/tour', async (req, reply) => {
    const r = await ws(req, reply);
    if (!r) return;
    const { action, file } = z.object({ action: TourAction, file: z.string().max(512).optional() }).parse(req.body);
    const s = runner.get(r.user.login, r.project.id);
    if (!s) return reply.code(404).send({ error: 'VS Code is not running for this project' });
    s.control.send({ type: 'tour', action, file });
    return { ok: true };
  });

  app.get('/api/workspaces/:course/tree', async (req, reply) => {
    const c = await ws(req, reply);
    return c && { tree: await c.w.tree() };
  });

  app.get('/api/workspaces/:course/file', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const { path: rel } = z.object({ path: z.string() }).parse(req.query);
    return { path: rel, content: await c.w.readFile(rel) };
  });

  app.put('/api/workspaces/:course/file', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const { path: rel, content } = z.object({ path: z.string(), content: z.string().max(512 * 1024) }).parse(req.body);
    await c.w.writeFile(rel, content);
    return { ok: true };
  });

  app.delete('/api/workspaces/:course/file', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const { path: rel } = z.object({ path: z.string() }).parse(req.query);
    await c.w.deleteFile(rel);
    return { ok: true };
  });

  app.post('/api/workspaces/:course/checkpoint', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const { message } = z.object({ message: z.string().max(200).optional() }).parse(req.body ?? {});
    return c.w.commit(message);
  });

  app.post('/api/workspaces/:course/reset', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const { path: rel, lesson } = z.object({ path: z.string(), lesson: z.string() }).parse(req.body);
    const course = c.course();
    if (!course.lessons.some((l) => l.id === lesson)) throw new PathError('unknown lesson', 404);
    const content = await c.w.resetFile(rel, await github.authedUrl(repos.template), snapshotBranch(course, lesson));
    return { path: rel, content };
  });

  app.get('/api/workspaces/:course/status', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const s = runner.get(c.user.login, c.project.id);
    const update = c.project.kind === 'course' ? pendingUpdates.get(studentRepoName(repos, c.user.login).toLowerCase()) : undefined;
    return {
      ...(await c.w.status()),
      simRunning: s?.simRunning ?? false,
      queuedBuilds: runner.queuedBuilds,
      toolchainUpdate: updateInfo(update),
    };
  });

  app.post('/api/workspaces/:course/toolchain-update/apply', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    return applyToolchainUpdate(c.user, c.project, c.w);
  });

  app.post('/api/workspaces/:course/conflict/dismiss', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    c.w.clearConflict();
    return { ok: true };
  });

  app.post('/api/workspaces/:course/build', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    await c.w.commit().catch(() => undefined); // "on Run": save first
    return (await runnerFor(c.user, c.project, c.w)).build();
  });

  app.post('/api/workspaces/:course/check-lesson', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    if (c.project.kind !== 'course') throw new PathError('Only training projects have lessons to check.', 400);
    const { lesson } = z.object({ lesson: z.string().max(200) }).parse(req.body);
    return checkLesson(c.user, c.project, c.w, await runnerFor(c.user, c.project, c.w), lesson);
  });

  app.get('/api/workspaces/:course/progress', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    return lessonProgress(c.w);
  });

  app.post('/api/workspaces/:course/sim/start', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    await c.w.commit().catch(() => undefined);
    return (await runnerFor(c.user, c.project, c.w)).startSim();
  });

  app.post('/api/workspaces/:course/sim/stop', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    await runner.get(c.user.login, c.project.id)?.stopSim();
    return { ok: true };
  });

  // ---- websockets ----------------------------------------------------------------------------

  // Browsers attach cookies to cross-origin websocket handshakes and CORS doesn't apply to them,
  // so check Origin ourselves (cross-site websocket hijacking).
  const siteOrigins = new Set([config.SITE_ORIGIN]);
  const ntOrigins = new Set([config.SITE_ORIGIN, config.ASCOPE_ORIGIN]);
  const originAllowed = (req: FastifyRequest, allowed: Set<string>) => {
    const origin = req.headers.origin;
    return origin === undefined || allowed.has(origin);
  };

  app.get('/api/workspaces/:course/console', { websocket: true }, (sock, req) => {
    if (!originAllowed(req, siteOrigins)) return sock.close(4403, 'origin not allowed');
    if (!req.user) return sock.close(4401, 'not signed in');
    const { course } = CourseParams.parse(req.params);
    const key = workspaceKey(req.user.login, course);
    const set = consoles.get(key) ?? new Set();
    consoles.set(key, set);
    set.add(sock);
    presence.attach(req.user, sock, course);
    // An open IDE page keeps its sandbox: not reaped as idle, warned before an image update.
    runner.get(req.user.login, course)?.attach(sock);
    sock.on('close', () => set.delete(sock));
    // The IDE page sends what the student does there in batches (tracker in the site's ide/activity.ts).
    const login = req.user.login;
    sock.on('message', (raw) => {
      if (!projects.has(course)) return;
      let msg: { type?: string; events?: unknown };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (msg?.type === 'activity') takeActivity(login, course, 'ide', msg.events);
    });
  });

  /** Pipes a browser websocket to a port inside the student's own runner container. */
  function proxyToRunner(port: number, origins: Set<string>, upstreamPath: (req: FastifyRequest) => string) {
    return (client: WebSocket, req: FastifyRequest) => {
      if (!originAllowed(req, origins)) return client.close(4403, 'origin not allowed');
      if (!req.user) return client.close(4401, 'not signed in');
      const { course } = CourseParams.parse(req.params);
      const s = runner.get(req.user.login, course);
      if (!s?.simRunning) return client.close(4409, 'simulation not running');
      s.touch();
      s.attach(client);
      presence.attach(req.user, client, course);
      // NT4 negotiates its version through the subprotocol. The browser side already settled on
      // one; ask upstream for exactly that so both ends speak the same version.
      const upstream = new WebSocket(`ws://${s.host}:${port}${upstreamPath(req)}`, client.protocol ? [client.protocol] : []);
      // Messages sent before upstream opens are queued with their text/binary flag: NT4 and
      // halsim_ws both reject JSON that arrives as a binary frame.
      const pending: { data: WebSocket.RawData; binary: boolean }[] = [];
      client.on('message', (data, isBinary) => {
        s.touch();
        if (upstream.readyState === WebSocket.OPEN) upstream.send(data, { binary: isBinary });
        else pending.push({ data, binary: isBinary });
      });
      upstream.on('open', () => pending.splice(0).forEach((m) => upstream.send(m.data, { binary: m.binary })));
      upstream.on('message', (data, isBinary) => client.readyState === WebSocket.OPEN && client.send(data, { binary: isBinary }));
      upstream.on('close', () => client.close());
      upstream.on('error', () => client.close(1011, 'upstream error'));
      client.on('close', () => upstream.close());
    };
  }

  // The student's VS Code (code-server in their sandbox), framed by the /ide page.
  await codeServerRoutes(app, {
    sessionFor: (user, project) => (workspaces.has(workspaceKey(user.login, project)) ? runner.get(user.login, project) : undefined),
    siteOrigin: config.SITE_ORIGIN,
    apiOrigin: config.API_ORIGIN,
    attach: (user, sock, project) => presence.attach(user, sock, project),
  });

  // Edits made in VS Code land on disk without going through the file API: look for them, so
  // autosave commits and pushes them like before.
  const editPoll = setInterval(() => {
    for (const [key, w] of workspaces) {
      const [login, project] = key.split('/');
      if (runner.get(login, project)) void w.checkForEdits().catch(() => undefined);
    }
  }, EDIT_POLL_MS);
  editPoll.unref();
  app.addHook('onClose', async () => clearInterval(editPoll));

  // Browser Driver Station / sim panel <-> halsim_ws_server.
  app.get('/api/workspaces/:course/halsim', { websocket: true }, proxyToRunner(HALSIM_PORT, siteOrigins, () => HALSIM_PATH));
  // AdvantageScope <-> NT4 server in the robot program. NT4 clients connect to /nt/<client-name>.
  app.get('/api/workspaces/:course/nt/:client', { websocket: true }, proxyToRunner(NT4_PORT, ntOrigins, (req) => {
    const { client } = z.object({ client: z.string().regex(/^[\w.-]+$/) }).parse(req.params);
    return `/nt/${client}`;
  }));

  // ---- GitHub push webhook: pick up commits pushed from a student's laptop ---------------------

  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    // Keep the raw body for webhook signature checks; parse JSON for everything else.
    (req as FastifyRequest & { rawBody?: string }).rawBody = body as string;
    try {
      done(null, body ? JSON.parse(body as string) : {});
    } catch (err) {
      done(err as Error, undefined);
    }
  });
  // Body-less POSTs (open, build, sim/start, ...) arrive through Cloudflare as chunked requests with
  // no Content-Type, which Fastify would otherwise reject with 415. Accept them as an empty body.
  app.addContentTypeParser('*', { parseAs: 'string' }, (_req, body, done) => {
    if (!body) return done(null, undefined);
    const err = Object.assign(new Error('Unsupported Media Type'), { statusCode: 415 });
    done(err, undefined);
  });

  github.webhooks.on('push', async ({ payload }) => {
    const full = payload.repository.full_name.toLowerCase();
    // The template was republished: open update PRs on every student repo that's behind.
    if (full === repos.template.toLowerCase()) {
      if (payload.ref === 'refs/heads/main') void runUpdates().catch((err) => app.log.error({ err: redactSecrets(String(err)) }, 'update PRs failed'));
      return;
    }
    // A student pushed (maybe from a laptop): read their progress files again next time.
    const login = full.startsWith(`${config.GITHUB_ORG}/`.toLowerCase()) ? loginOfRepo(repos, full.slice(config.GITHUB_ORG.length + 1)) : undefined;
    if (login) for (const c of courses.values()) progressCache.delete(`${login}/${c.id}`);
    await syncRepo(full, payload.ref);
  });

  /** Pulls a push into the open workspaces of that repo and branch (all of a student's courses). */
  async function syncRepo(full: string, ref?: string): Promise<void> {
    for (const w of repoToWorkspaces.get(full.toLowerCase()) ?? []) {
      if (ref && ref !== `refs/heads/${w.branch}`) continue;
      await w.sync().catch((err) => app.log.warn({ err: redactSecrets(String(err)), repo: full }, 'pull failed'));
    }
    // A mentor may have merged the update PR on GitHub.
    const name = full.split('/')[1] ?? full;
    if (pendingUpdates.has(name)) await refreshPendingUpdate(name);
  }

  /**
   * Every UPDATE_CHECK_MINUTES (and soon after start): the safety net under the webhooks. Pulls any
   * student repo that moved on GitHub into its open workspaces (a push from a laptop, a merged update
   * PR, a mentor's edit), and opens update PRs on repos that are behind the published template
   * (every repo when the template moved, else the ones that moved). One GitHub listing of the org's
   * repos per check; a repo is only read when its last push changed.
   */
  const pushedSeen = new Map<string, string | null>();
  let publishedSeen: string | undefined;
  async function updateCheck(): Promise<void> {
    const latest = await publishedCommit().catch(() => undefined);
    const list = (await github.listStudentRepos()).filter((r) => loginOfRepo(repos, r.name));
    const moved = list.filter((r) => !pushedSeen.has(r.name) || pushedSeen.get(r.name) !== r.pushedAt);
    for (const r of moved) await syncRepo(`${config.GITHUB_ORG}/${r.name}`);
    if (latest) {
      const only = latest !== publishedSeen ? undefined : moved.map((r) => r.name);
      if (!only || only.length) await runUpdates({ only });
    }
    for (const r of list) pushedSeen.set(r.name, r.pushedAt);
    publishedSeen = latest;
  }

  app.post('/webhooks/github', async (req, reply) => {
    const raw = (req as FastifyRequest & { rawBody?: string }).rawBody ?? '';
    try {
      await github.webhooks.verifyAndReceive({
        id: String(req.headers['x-github-delivery']),
        name: String(req.headers['x-github-event']) as 'push',
        signature: String(req.headers['x-hub-signature-256']),
        payload: raw,
      });
    } catch (err) {
      app.log.warn({ err }, 'webhook rejected');
      return reply.code(401).send();
    }
    return { ok: true };
  });

  // ---- mentors -------------------------------------------------------------------------------

  /**
   * A signed-in mentor, or a 403. The session's mentor flag is set at sign-in; membership of the
   * mentor team is checked again every few minutes, so someone taken off it loses access then, not
   * when their cookie runs out.
   */
  const requireMentor = async (req: FastifyRequest, reply: FastifyReply): Promise<Session | undefined> => {
    const user = requireUser(req, reply);
    if (!user) return undefined;
    if (!user.mentor || !(await stillMentor(user.login))) {
      reply.code(403).send({ error: 'mentors only' });
      return undefined;
    }
    return user;
  };

  /** Every login the mentors' page knows: anyone with activity, a working copy, or a student repo. */
  async function knownLogins(): Promise<string[]> {
    const all = new Set(await activity.logins());
    for (const d of await fs.promises.readdir(config.WORKSPACES_DIR).catch(() => [] as string[])) {
      if (/^[a-z0-9-]{1,39}$/.test(d)) all.add(d);
    }
    for (const p of presence.list()) all.add(p.login.toLowerCase());
    for (const r of await studentRepos()) all.add(r.login);
    return [...all].sort();
  }

  /** The org's student training repos, by login and course folder (GitHub, cached for a few minutes). */
  let repoCache: { at: number; repos: { login: string; course: string; pushedAt: string | null; url: string }[] } | undefined;
  async function studentRepos() {
    if (repoCache && Date.now() - repoCache.at < MENTOR_CACHE_MS) return repoCache.repos;
    let list: { name: string; pushedAt: string | null; url: string }[] = [];
    try {
      list = await github.listStudentRepos();
    } catch (err) {
      app.log.warn({ err: redactSecrets(String(err)) }, "mentors: couldn't list the student repos");
      return repoCache?.repos ?? [];
    }
    // One repo per student; each course is a folder in it.
    const found = list.flatMap((r) => {
      const login = loginOfRepo(repos, r.name);
      return login ? [...courses.values()].map((c) => ({ login, course: c.id, pushedAt: r.pushedAt, url: r.url })) : [];
    });
    repoCache = { at: Date.now(), repos: found };
    return found;
  }

  /**
   * A student's passed lessons in each course: from their working copy here, else from their repo on
   * GitHub (work done only on a laptop), cached for a few minutes.
   */
  async function progressOf(login: string): Promise<Record<string, Progress>> {
    const out: Record<string, Progress> = {};
    const studentHas = new Set((await studentRepos()).filter((r) => r.login === login).map((r) => r.course));
    for (const c of courses.values()) {
      const key = `${login}/${c.id}`;
      const hit = progressCache.get(key);
      if (hit && Date.now() - hit.at < MENTOR_CACHE_MS) {
        out[c.id] = hit.progress;
        continue;
      }
      const local = path.join(workspaceRoot(login, c.id), c.folder, PROGRESS_PATH);
      let text = await fs.promises.readFile(local, 'utf8').catch(() => undefined);
      if (text === undefined && studentHas.has(c.id)) text = await github.readRepoFile(studentRepoName(repos, login), `${c.folder}/${PROGRESS_PATH}`).catch(() => undefined);
      const progress = parseProgress(text);
      progressCache.set(key, { at: Date.now(), progress });
      out[c.id] = progress;
    }
    return out;
  }

  const TzQuery = z.object({ tz: z.coerce.number().int().min(-840).max(840).default(0) });
  const LoginParams = z.object({ login: z.string().regex(/^[A-Za-z0-9-]{1,39}$/).transform((s) => s.toLowerCase()) });

  /** One student's summary (mentor.ts) from their events and progress. */
  async function studentSummary(login: string, tz: number, on: Map<string, { name: string }>) {
    const events = await activity.all(login);
    return summarize({ login, name: on.get(login)?.name, on: on.has(login), events, courses: [...courses.values()], progress: await progressOf(login), now: Date.now(), tzOffset: tz });
  }
  const onNow = () => new Map(presence.list().map((p) => [p.login.toLowerCase(), { name: p.name, mentor: p.mentor }]));
  const isMentorLogin = async (login: string, events?: ActivityEvent[]) =>
    onNow().get(login)?.mentor ?? [...(events ?? (await activity.all(login)))].reverse().find((e) => e.type === 'signed-in')?.data?.mentor === true;

  /** The org's student training repos (name, last push, link). */
  app.get('/api/mentor/students', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    return { repos: await github.listStudentRepos() };
  });

  /** Everyone, most recently active first: the overview's rows. `?tz=`: the browser's timezone offset. */
  app.get('/api/mentor/overview', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { tz } = TzQuery.parse(req.query);
    const on = onNow();
    const repos = await studentRepos();
    const students = [];
    for (const login of await knownLogins()) {
      const sum = await studentSummary(login, tz, on);
      students.push({
        ...sum,
        mentor: await isMentorLogin(login),
        // The lesson lists are for the detail page: the overview keeps the counts.
        courses: sum.courses.map(({ lessons: _l, ...c }) => c),
        repos: repos.filter((r) => r.login === login).map((r) => ({ course: r.course, pushedAt: r.pushedAt, url: r.url })),
      });
    }
    students.sort((a, b) => Number(b.on) - Number(a.on) || (b.lastActive ?? '').localeCompare(a.lastActive ?? '') || a.login.localeCompare(b.login));
    return {
      students,
      courses: [...courses.values()].map((c) => ({ id: c.id, title: c.title, lessons: c.lessons.length })),
      projects: [...projects.values()].map((p) => ({ id: p.id, title: p.title, kind: p.kind })),
    };
  });

  /** One student: their summary with every lesson, their week-by-hour activity, and their repos. */
  app.get('/api/mentor/students/:login', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const { tz } = TzQuery.parse(req.query);
    const events = await activity.all(login);
    const sum = await studentSummary(login, tz, onNow());
    return {
      ...sum,
      mentor: await isMentorLogin(login, events),
      grid: activityGrid(events, Date.now(), tz),
      presence: presence.list().find((p) => p.login.toLowerCase() === login),
      repos: (await studentRepos()).filter((r) => r.login === login),
      snapshotProjects: await activity.snapshotProjects(login),
      eventCount: events.length,
    };
  });

  /** A page of one student's events, newest first: `before` (ISO), `limit`, `type`/`src` (comma lists), `project`. */
  app.get('/api/mentor/students/:login/events', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const q = z
      .object({
        before: z.string().max(40).optional(),
        limit: z.coerce.number().int().min(1).max(2000).default(300),
        type: z.string().max(4000).optional(),
        src: z.string().max(100).optional(),
        project: z.string().max(80).optional(),
      })
      .parse(req.query);
    const list = (v?: string) => v?.split(',').map((x) => x.trim()).filter(Boolean);
    return { events: await activity.page(login, { before: q.before, limit: q.limit, types: list(q.type), sources: list(q.src), project: q.project }) };
  });

  /** The files a student's VS Code snapshotted in a project (their typing history). */
  app.get('/api/mentor/students/:login/files', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const { project } = z.object({ project: z.string().regex(/^[a-z0-9-]{1,80}$/) }).parse(req.query);
    return { files: await activity.snapshotFiles(login, project) };
  });

  /** Every snapshot of one file, oldest first: the replay. */
  app.get('/api/mentor/students/:login/files/history', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const q = z.object({ project: z.string().regex(/^[a-z0-9-]{1,80}$/), path: z.string().min(1).max(512) }).parse(req.query);
    return { snapshots: await activity.snapshotHistory(login, q.project, q.path) };
  });

  /** Their plain-text log (student-log.ts), as the server app's People page shows it. */
  app.get('/api/mentor/students/:login/log', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const { lines } = z.object({ lines: z.coerce.number().int().min(1).max(20_000).default(2000) }).parse(req.query);
    return { lines: await studentLogs.read(login, lines) };
  });

  /** Everything recorded about a student, as a JSON download. */
  app.get('/api/mentor/students/:login/export', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const log = await studentLogs.read(login, Infinity);
    return reply
      .type('application/json; charset=utf-8')
      .header('content-disposition', `attachment; filename="activity-${login}.json"`)
      .send(Readable.from(activity.exportJson(login, { log })));
  });

  /**
   * Deletes a student's recorded activity, typing snapshots and log. Their code and
   * their lesson progress are in their repo and stay. `confirm`: their login, typed by the mentor.
   */
  app.delete('/api/mentor/students/:login/activity', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { login } = LoginParams.parse(req.params);
    const { confirm } = z.object({ confirm: z.string().max(100).optional() }).parse(req.body ?? {});
    if (confirm?.trim().toLowerCase() !== login) return reply.code(400).send({ error: `Type ${login} to confirm.` });
    await activity.remove(login);
    await studentLogs.remove(login);
    app.log.info({ event: 'activity-deleted', login, by: req.user?.login }, `${req.user?.login} deleted ${login}'s activity`);
    return { ok: true };
  });

  /** "Where do students get stuck": every lesson of a course across every student who isn't a mentor. */
  app.get('/api/mentor/lessons', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const { course: id } = z.object({ course: z.string().regex(/^[a-z0-9-]+$/) }).parse(req.query);
    const course = getCourse(id);
    const on = onNow();
    const rows = [];
    for (const login of await knownLogins()) {
      const events = await activity.all(login);
      if (await isMentorLogin(login, events)) continue;
      const sum = summarize({ login, on: on.has(login), events, courses: [course], progress: await progressOf(login), now: Date.now() });
      rows.push({ login, stats: sum.courses[0], current: sum.current });
    }
    return { course: { id: course.id, title: course.title }, lessons: lessonsAcross(course, rows) };
  });

  /**
   * Live events for the mentors' page: every student's (`?login=` for one), as they're recorded.
   * Snapshots aren't sent (they're large); the page fetches them when it needs them.
   */
  app.get('/api/mentor/live', { websocket: true }, (sock, req) => {
    if (!originAllowed(req, siteOrigins)) return sock.close(4403, 'origin not allowed');
    const user = req.user;
    if (!user) return sock.close(4401, 'not signed in');
    const { login } = z.object({ login: z.string().regex(/^[A-Za-z0-9-]{1,39}$/).optional() }).parse(req.query);
    void stillMentor(user.login).then((ok) => {
      if (!user.mentor || !ok) return sock.close(4403, 'mentors only');
      const want = login?.toLowerCase();
      const off = activity.subscribe((who, e) => {
        if (want && who !== want) return;
        if (sock.readyState === WebSocket.OPEN) sock.send(JSON.stringify({ login: who, event: e }));
      });
      // Taken off the mentor team while watching: stop.
      const recheck = setInterval(() => void stillMentor(user.login).then((still) => !still && sock.close(4403, 'mentors only')), MENTOR_CACHE_MS);
      recheck.unref();
      sock.on('close', () => {
        off();
        clearInterval(recheck);
      });
    });
  });

  /** Runs update PRs now (every student repo, or ?repo=), or previews them with ?dryRun=1. */
  app.post('/api/mentor/updates', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    const q = z.object({ repo: z.string().regex(/^[A-Za-z0-9._-]+$/).optional(), dryRun: z.enum(['0', '1', 'true', 'false']).optional() }).parse(req.query);
    const dryRun = q.dryRun === '1' || q.dryRun === 'true';
    return { dryRun, run: await runUpdates({ dryRun, only: q.repo ? [q.repo] : undefined }) };
  });

  app.get('/api/mentor/updates', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    return { run: lastUpdateRun, publishedCommit: await publishedCommit().catch(() => undefined) };
  });

  /** The last server update's environment reset (environments.ts): what was rescued, and any working copy kept. */
  app.get('/api/mentor/environment-reset', async (req, reply) => {
    if (!(await requireMentor(req, reply))) return;
    return { report: environmentReset ?? (await readResetReport(config.WORKSPACES_DIR)) };
  });

  // ---- who is on (the FRC 190 Training Server app's People page; needs the setup code) ---------

  /**
   * Signs a person out now: saves and closes their workspaces and stops their sandboxes. Their
   * work is committed and pushed first, like an autosave.
   */
  async function kick(login: string, by: string): Promise<{ wasOn: boolean; saved: string[] }> {
    const wasOn = presence.kick(login, by);
    const saved: string[] = [];
    const prefix = `${login.toLowerCase()}/`;
    for (const [key, w] of [...workspaces]) {
      if (!key.startsWith(prefix)) continue;
      const project = key.slice(prefix.length);
      workspaces.delete(key);
      for (const set of repoToWorkspaces.values()) set.delete(w);
      w.dispose();
      try {
        await w.commit('Saved when a mentor signed you out');
        saved.push(project);
      } catch (err) {
        app.log.warn({ event: 'session', login, project, err: redactSecrets(String(err)) }, `session: couldn't save ${login}'s ${project} while signing them out`);
      }
      for (const sock of consoles.get(key) ?? []) sock.close(4401, 'signed out by a mentor');
      consoles.delete(key);
      await runner.end(login, project, 'signed out by an admin');
    }
    return { wasOn, saved };
  }

  if (setupGuard) {
    app.get('/setup/people', async (req, reply) => {
      if (!setupGuard(req, reply)) return;
      return { people: presence.list() };
    });

    /** Everyone with a log (student-log.ts), most recently active first, and whether they're on now. */
    app.get('/setup/students', async (req, reply) => {
      if (!setupGuard(req, reply)) return;
      const on = new Set(presence.list().map((p) => p.login.toLowerCase()));
      return { students: (await studentLogs.list()).map((s) => ({ ...s, on: on.has(s.login) })) };
    });

    /** The end of one person's log: `lines` lines (default 2000, at most 20000), oldest first. */
    app.get('/setup/students/:login/log', async (req, reply) => {
      if (!setupGuard(req, reply)) return;
      const { login } = z.object({ login: z.string().regex(/^[A-Za-z0-9-]{1,39}$/) }).parse(req.params);
      const { lines } = z.object({ lines: z.coerce.number().int().min(1).max(20_000).default(2000) }).parse(req.query);
      return { login: login.toLowerCase(), lines: await studentLogs.read(login, lines) };
    });

    app.post('/setup/people/kick', async (req, reply) => {
      if (!setupGuard(req, reply, { post: true })) return;
      const { login } = z.object({ login: z.string().regex(/^[A-Za-z0-9-]{1,39}$/) }).parse(req.body);
      return { ok: true, ...(await kick(login, 'an admin (FRC 190 Training Server app)')) };
    });
  }

  app.get('/healthz', async () => ({ ok: true, instance: setup?.instance, version: serverVersion() }));

  /**
   * What this server is running, for the IDE's status bar and Help: About. Build numbers only.
   * server: this image (CI sets FRC190_SERVER_VERSION/SHA); runner: the student sandbox image's
   * labels; platform: the installed app/installer, which start.sh passes in.
   */
  app.get('/api/version', async () => {
    const labels = await runner.imageLabels();
    return {
      server: { version: serverVersion(), sha: process.env.FRC190_SERVER_SHA || '' },
      runner: {
        version: labels['org.opencontainers.image.version'] ?? '',
        deps: labels['frc190.deps'] ?? '',
        wpilib: labels['frc190.wpilib'] ?? '',
      },
      platform: { version: process.env.FRC190_PLATFORM_VERSION || '', os: process.env.FRC190_PLATFORM || '' },
    };
  });

  // Catch repos made from an older template, a publish the server missed while it was off, or a
  // webhook that never came: soon after start, then every UPDATE_CHECK_MINUTES.
  if (config.TOOLCHAIN_UPDATES_ON_START) {
    let checking = false;
    const tick = () => {
      if (checking) return;
      checking = true;
      void updateCheck()
        .catch((err) => app.log.warn({ err: redactSecrets(String(err)) }, 'update check failed'))
        .finally(() => (checking = false));
    };
    const startup = setTimeout(tick, 30_000);
    const every = setInterval(tick, config.UPDATE_CHECK_MINUTES * 60_000);
    startup.unref();
    every.unref();
    app.addHook('onClose', async () => {
      clearTimeout(startup);
      clearInterval(every);
    });
  }

  // ---- the host's update loop (platform/stack) ---------------------------------------------

  /**
   * Warns everyone in the IDE that the server restarts in `seconds` (an update): the IDE counts down,
   * saves, and goes back to the knowledge base. Only from this computer: never through Cloudflare,
   * and only with the token in <STATE_DIR>/local-token. Answers how many IDEs were told.
   */
  app.post('/api/local/restart-notice', async (req, reply) => {
    if (req.headers['cf-ray'] || req.headers['cf-connecting-ip']) return reply.code(404).send();
    const given = req.headers['x-local-token'];
    if (!localToken || typeof given !== 'string' || !sameSecret(given, localToken)) return reply.code(403).send({ error: 'forbidden' });
    const { seconds, reason } = z
      .object({ seconds: z.number().int().min(0).max(300).default(15), reason: z.string().max(200).default('an update') })
      .parse(req.body ?? {});
    const data = JSON.stringify({ type: 'server', event: 'restarting', seconds, reason });
    let connected = 0;
    for (const set of consoles.values()) {
      for (const sock of set) {
        if (sock.readyState !== WebSocket.OPEN) continue;
        sock.send(data);
        connected++;
      }
    }
    app.log.info({ connected, seconds, reason }, `restarting in ${seconds} s for ${reason}: told ${connected} open IDE(s)`);
    return { connected };
  });

  app.addHook('onClose', async () => {
    clearTimeout(pruneSoon);
    clearInterval(pruneDaily);
    presence.dispose();
    // Save everyone's work before going down (an update, a restart from the app, a reboot): commit
    // and push every open workspace. A Windows update replaces the disk the working copies are on.
    const open = [...workspaces.values()];
    if (open.length) {
      const saved = await Promise.race([
        Promise.allSettled(open.map((w) => w.commit('Autosave before server restart'))),
        new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 20_000).unref()),
      ]);
      if (saved === 'timeout') app.log.warn(`saving ${open.length} workspace(s) before shutdown took over 20 s; going down anyway`);
      else {
        const failed = saved.filter((r) => r.status === 'rejected').length;
        app.log.info(`saved ${open.length - failed} of ${open.length} open workspace(s) before shutdown`);
      }
    }
    for (const w of workspaces.values()) w.dispose();
    await runner.shutdown();
    await activity.flush();
  });

  return app;
}

/**
 * Strips credentials from an error message before it leaves the server: git puts the
 * authenticated clone URL (https://x-access-token:<token>@github.com/...) in its errors.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/(https?:\/\/)[^/\s@]+@/g, '$1***@')
    .replace(/\bgh[opsu]_[A-Za-z0-9]{20,}\b/g, '***')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '***')
    .slice(0, 500);
}

/** Constant-time comparison of two secrets. */
function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** "05-drive-gains" → "05 · drive gains", for the IDE's lesson pickers. */
export { lessonTitle };
