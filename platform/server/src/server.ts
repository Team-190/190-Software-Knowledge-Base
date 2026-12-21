import crypto from 'node:crypto';
import path from 'node:path';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import WebSocket from 'ws';
import { z } from 'zod';
import type { Config } from './config.js';
import { loadCourses, snapshotBranch, studentRepoName, type Course } from './courses.js';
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
import { describeError, TOOLCHAIN_BRANCH, updateCourse, type CourseRun, type UpdatePr } from './toolchain-updates.js';
import { LESSON_BRANCH_PREFIX, updateLessonCourse, updateLessonRepo } from './lesson-updates.js';
import { Workspace } from './workspace.js';
import { StudentLogs } from './student-log.js';

declare module 'fastify' {
  interface FastifyRequest {
    user: Session | null;
  }
}

/** How often open workspaces are checked for edits made in VS Code (which writes files directly). */
const EDIT_POLL_MS = 5_000;
/** The tools the IDE page opens beside VS Code. */
const ToolId = z.enum(['ds', 'ascope', 'elastic', 'pathplanner', 'docs']);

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
  | 'toolchainHost'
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

export async function buildServer({ config, github, runner, setup, localToken, studentLogs: givenLogs }: Deps) {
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
  const courses = loadCourses(config.TRAINING_DIR);
  const teamRepos = loadTeamRepos(config.TRAINING_DIR);
  const projects = loadProjects(config.TRAINING_DIR, courses, teamRepos);
  const workspaces = new Map<string, Workspace>();
  /** Open workspaces per GitHub repo (lowercase full name). A team repo has one per student. */
  const repoToWorkspaces = new Map<string, Set<Workspace>>();
  /** Open update PR (toolchain first, then lessons) per student repo name (lowercase), shown in the IDE. */
  const pendingUpdates = new Map<string, UpdatePr>();
  /** The last toolchain-update run per course, for mentors. */
  const toolchainRuns = new Map<string, CourseRun>();
  /** The last lesson-update run per course, for mentors. */
  const lessonRuns = new Map<string, CourseRun>();
  const isLessonPr = (pr: UpdatePr) => pr.branch.startsWith(LESSON_BRANCH_PREFIX);
  /** What the IDE gets about a waiting update PR. */
  const updateInfo = (u: UpdatePr | undefined) => u && { url: u.url, title: u.title, kind: isLessonPr(u) ? ('lessons' as const) : ('toolchain' as const) };

  async function refreshPendingUpdate(repoName: string): Promise<void> {
    try {
      // Toolchain PRs first: build files before lesson files.
      const prs = (await (await github.toolchainHost()).listUpdatePrs(repoName)).sort((a, b) => Number(isLessonPr(a)) - Number(isLessonPr(b)));
      const key = repoName.toLowerCase();
      const before = pendingUpdates.get(key)?.url;
      if (prs[0]) pendingUpdates.set(key, prs[0]);
      else pendingUpdates.delete(key);
      // The IDE reads this through /status, which it may have asked for before this lookup ended
      // (the lookup runs in the background on open) or before the PR existed: tell an open IDE to
      // ask again. Any 'git' event makes it re-fetch /status.
      if (pendingUpdates.get(key)?.url !== before) {
        const course = [...courses.values()]
          .filter((c) => key.startsWith(c.studentRepoPrefix.toLowerCase()))
          .sort((a, b) => b.studentRepoPrefix.length - a.studentRepoPrefix.length)[0];
        if (course) {
          const login = key.slice(course.studentRepoPrefix.length);
          broadcast(login, course.id, { type: 'git', event: 'toolchain-update' });
          toEditor(login, course.id, { type: 'toolchainUpdate', update: updateInfo(pendingUpdates.get(key)) });
        }
      }
    } catch (err) {
      app.log.warn({ err: redactSecrets(String(err)) }, `toolchain-update lookup failed for ${repoName}`);
    }
  }

  async function runToolchainUpdates(course: Course, dryRun = false): Promise<CourseRun> {
    const run = await updateCourse(await github.toolchainHost(), course, { dryRun });
    if (!dryRun) {
      toolchainRuns.set(course.id, run);
      for (const r of run.results) if (r.status === 'opened') void refreshPendingUpdate(r.repo);
    }
    const counts = run.results.reduce<Record<string, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
    app.log.info({ course: course.id, counts, note: run.note, dryRun }, 'toolchain updates');
    return run;
  }

  async function runLessonUpdates(course: Course, dryRun = false): Promise<CourseRun> {
    const run = await updateLessonCourse(await github.toolchainHost(), course, { dryRun });
    if (!dryRun) {
      lessonRuns.set(course.id, run);
      for (const r of run.results) if (r.status === 'opened' || r.status === 'current') void refreshPendingUpdate(r.repo);
    }
    const counts = run.results.reduce<Record<string, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
    app.log.info({ course: course.id, counts, note: run.note, dryRun }, 'lesson updates');
    return run;
  }

  await app.register(cookie);
  // methods: @fastify/cors only allows GET/HEAD/POST by default, which blocked the IDE's file saves
  // (PUT) and deletes cross-origin (site and API are on different hosts).
  await app.register(cors, { origin: config.SITE_ORIGIN, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'] });
  await app.register(websocket);

  const setupGuard: SetupGuard | undefined = setup ? await setupRoutes(app, setup) : undefined;

  /** Who is on now; sign-ins, sign-outs and kicks are logged with the rest of the server's log. */
  const presence = new Presence(app.log, setup ? path.join(setup.store.dir, 'signed-out.json') : undefined);
  presence.onPersonLog = (login, text, project) => studentLogs.write(login, project, text);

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
    project.kind === 'course' ? `${config.GITHUB_ORG}/${studentRepoName(project.course, login)}` : project.team.repo;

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
        : await github.ensureStudentRepo(project.course.templateRepo, studentRepoName(project.course, user.login), user);
      ws = new Workspace({
        root: workspaceRoot(user.login, project.id),
        remoteUrl: () => github.authedUrl(repo),
        author: { name: user.name || user.login, email: noreplyEmail({ id: user.id, login: user.login, name: user.name }) },
        branch,
        policy: project.policy,
        // Conflict side branches can't live under students/<login>/ (that's a branch already).
        parkPrefix: team ? `web-autosave/${user.login.toLowerCase()}/` : undefined,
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
    if (project.kind === 'course') void refreshPendingUpdate(studentRepoName(project.course, user.login));
    return ws;
  }

  /** A workspace's saves, pulls and conflicts, in the student's log. */
  function gitLog(login: string, project: string, e: { type: string; detail?: string }): void {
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
    const s = await runner.session(user.login, project.id, ws.root, {
      mainClass: project.mainClass,
      simTask: project.simTask,
      java: project.java,
      policy: project.policy,
    });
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
    const update = project.kind === 'course' ? pendingUpdates.get(studentRepoName(project.course, user.login).toLowerCase()) : undefined;
    return {
      project: { id: project.id, kind: project.kind, title: project.title, repo: repoOf(project, user.login), branch: w?.branch ?? 'main' },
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
      case 'simulate':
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
          await w.resetFile(rel, await github.authedUrl(project.course.templateRepo), snapshotBranch(lesson));
          studentLogs.write(user.login, project.id, `reset ${rel} to the start of lesson ${lesson}`);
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
   * Merges the student's waiting update PR (after saving their edits) and pulls it in. A lesson
   * update is worked out again first: the student may have edited one of its files since it opened.
   */
  async function applyToolchainUpdate(user: Session, project: Project, w: Workspace): Promise<{ ok: true }> {
    if (project.kind !== 'course') throw new PathError('not a training course', 404);
    const name = studentRepoName(project.course, user.login);
    const pr = pendingUpdates.get(name.toLowerCase());
    if (!pr) throw new PathError('no update waiting', 404);
    // Save first, so the student's latest edits are on main before the merge; the push webhook
    // then pulls the merge into the workspace (and sync() is called here too, for no-webhook setups).
    await w.commit().catch(() => undefined);
    const host = await github.toolchainHost();
    try {
      let merge: UpdatePr | undefined = pr;
      if (isLessonPr(pr)) {
        const template = await host.readTemplate(project.course.templateRepo);
        if (!template) throw new Error(`${project.course.templateRepo} has no main branch`);
        const r = await updateLessonRepo(host, project.course, name, template, { replace: true });
        if (r.status === 'error') throw new Error(r.error);
        merge = r.opened; // undefined: nothing left to bring over (the old PR was closed)
      }
      if (merge) await host.mergeUpdatePr(name, merge);
    } catch (err) {
      throw Object.assign(new Error(describeError(err)), { statusCode: 502 });
    }
    pendingUpdates.delete(name.toLowerCase());
    studentLogs.write(user.login, project.id, `applied the project update (${isLessonPr(pr) ? 'lesson files' : 'toolchain'})`);
    await w.sync();
    // A second update (the other kind) may be waiting too.
    await refreshPendingUpdate(name);
    if (!pendingUpdates.has(name.toLowerCase())) toEditor(user.login, project.id, { type: 'toolchainUpdate' });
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
    if (req.user) presence.signedOff(req.user);
    reply.clearCookie(SESSION_COOKIE, { path: '/', domain: config.COOKIE_DOMAIN });
    return { ok: true };
  });

  app.get('/api/me', async (req) => ({ user: req.user }));

  app.get('/api/courses', async () =>
    [...courses.values()].map((c) => ({ id: c.id, title: c.title, lessons: c.lessons })),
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
    const content = await c.w.resetFile(rel, await github.authedUrl(course.templateRepo), snapshotBranch(lesson));
    return { path: rel, content };
  });

  app.get('/api/workspaces/:course/status', async (req, reply) => {
    const c = await ws(req, reply);
    if (!c) return;
    const s = runner.get(c.user.login, c.project.id);
    const update = c.project.kind === 'course' ? pendingUpdates.get(studentRepoName(c.project.course, c.user.login).toLowerCase()) : undefined;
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
    // A course's toolchain was republished: open update PRs on its student repos.
    const course = [...courses.values()].find((c) => c.templateRepo.toLowerCase() === full);
    if (course && payload.ref === `refs/heads/${TOOLCHAIN_BRANCH}`) {
      void runToolchainUpdates(course).catch((err) => app.log.error({ err: redactSecrets(String(err)) }, 'toolchain updates failed'));
      return;
    }
    // Its lessons were republished: open lesson-update PRs.
    if (course && payload.ref === 'refs/heads/main') {
      void runLessonUpdates(course).catch((err) => app.log.error({ err: redactSecrets(String(err)) }, 'lesson updates failed'));
      return;
    }
    for (const w of repoToWorkspaces.get(full) ?? []) {
      if (payload.ref !== `refs/heads/${w.branch}`) continue;
      await w.sync();
      // A mentor may have merged the update PR on GitHub.
      if (pendingUpdates.has(payload.repository.name.toLowerCase())) await refreshPendingUpdate(payload.repository.name);
    }
  });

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

  app.get('/api/mentor/students', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    if (!user.mentor) return reply.code(403).send({ error: 'mentors only' });
    return { repos: await github.listStudentRepos() };
  });

  /** Runs toolchain updates now (all courses, or ?course=), or previews them with ?dryRun=1. */
  app.post('/api/mentor/toolchain-updates', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    if (!user.mentor) return reply.code(403).send({ error: 'mentors only' });
    const q = z.object({ course: z.string().optional(), dryRun: z.enum(['0', '1', 'true', 'false']).optional() }).parse(req.query);
    const list = q.course ? [getCourse(q.course)] : [...courses.values()];
    const dryRun = q.dryRun === '1' || q.dryRun === 'true';
    const runs: CourseRun[] = [];
    for (const c of list) runs.push(await runToolchainUpdates(c, dryRun));
    return { dryRun, runs };
  });

  app.get('/api/mentor/toolchain-updates', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    if (!user.mentor) return reply.code(403).send({ error: 'mentors only' });
    return { runs: [...toolchainRuns.values()] };
  });

  /** Runs lesson updates now (all courses, or ?course=), or previews them with ?dryRun=1. */
  app.post('/api/mentor/lesson-updates', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    if (!user.mentor) return reply.code(403).send({ error: 'mentors only' });
    const q = z.object({ course: z.string().optional(), dryRun: z.enum(['0', '1', 'true', 'false']).optional() }).parse(req.query);
    const list = q.course ? [getCourse(q.course)] : [...courses.values()];
    const dryRun = q.dryRun === '1' || q.dryRun === 'true';
    const runs: CourseRun[] = [];
    for (const c of list) runs.push(await runLessonUpdates(c, dryRun));
    return { dryRun, runs };
  });

  app.get('/api/mentor/lesson-updates', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    if (!user.mentor) return reply.code(403).send({ error: 'mentors only' });
    return { runs: [...lessonRuns.values()] };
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

  // Catch repos made from an older template, or a publish the server missed while it was off.
  if (config.TOOLCHAIN_UPDATES_ON_START) {
    const startup = setTimeout(() => {
      void (async () => {
        for (const c of courses.values()) {
          await runToolchainUpdates(c).catch((err) => app.log.warn({ err: redactSecrets(String(err)) }, `toolchain updates for ${c.id} failed`));
          await runLessonUpdates(c).catch((err) => app.log.warn({ err: redactSecrets(String(err)) }, `lesson updates for ${c.id} failed`));
        }
      })();
    }, 30_000);
    startup.unref();
    app.addHook('onClose', async () => clearTimeout(startup));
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
export function lessonTitle(id: string): string {
  const m = /^(\d+)-(.*)$/.exec(id);
  return m ? `${m[1]} · ${m[2].replace(/-/g, ' ')}` : id.replace(/-/g, ' ');
}
