import type { LessonCheckResult } from './lessonBridge';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { rememberMentor } from '../mentor/isMentor';

/** What the training server runs (GET /api/version): shown in the IDE's status bar and Help: About. */
export type ServerVersion = {
  server: { version: string; sha: string };
  runner: { version: string; deps: string; wpilib: string };
  platform: { version: string; os: string };
};

/** One line per part, for tooltips and Help: About. */
export function versionLines(v: ServerVersion): string[] {
  return [
    `Server ${v.server.version}${v.server.sha ? ` (${v.server.sha.slice(0, 7)})` : ''}`,
    `Sandbox ${v.runner.version || '?'}${v.runner.wpilib ? `, WPILib ${v.runner.wpilib}` : ''}${v.runner.deps ? `, deps ${v.runner.deps}` : ''}`,
    `App ${v.platform.version || '?'}${v.platform.os ? ` (${v.platform.os})` : ''}`,
  ];
}

export type User = { id: number; login: string; name: string; mentor: boolean };
export type TreeEntry = { path: string; writable: boolean };
export type Diagnostic = {
  file: string;
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
};
export type WorkspaceStatus = {
  dirty: boolean;
  lastCommit?: { sha: string; message: string; date: string };
  conflictBranch?: string;
  simRunning?: boolean;
  queuedBuilds?: number;
  /** An open PR that moves the student's repo to the course's current toolchain. */
  toolchainUpdate?: { url: string; title: string };
};
/** runtime: a robot project, or a plain Java program (course.json "runtime": "java") that runs in a terminal. */
export type CourseInfo = { id: string; title: string; lessons: { id: string; doc: string }[]; runtime?: 'robot' | 'java'; mainClass?: string };
/** Something the IDE can open: a training track, or one of the team's robot repos. */
export type ProjectInfo = {
  id: string;
  kind: 'course' | 'team';
  title: string;
  description?: string;
  /** Team repos: owner/name and the student's own branch in it. */
  repo?: string;
  branch?: string;
  lessons?: number;
  /** The student already has a working copy on the server. */
  opened: boolean;
};
export type OpenResult = {
  repo: string;
  branch?: string;
  kind?: 'course' | 'team';
  title?: string;
  /** The student's VS Code, relative to the API (`/vscode/<project>/?folder=...`); unset if the server has none. */
  editor?: string;
  tree: TreeEntry[];
  status: WorkspaceStatus;
};

export function useApiBase(): { api: string; ascope: string } {
  const { siteConfig } = useDocusaurusContext();
  return {
    api: String(siteConfig.customFields?.trainingApiUrl ?? ''),
    ascope: String(siteConfig.customFields?.advantageScopeUrl ?? ''),
  };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Thin client for platform/server. Cookies carry the session, so every call sends credentials. */
export class Api {
  constructor(readonly base: string) {}

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text();
    if (!res.ok) throw new ApiError(res.status, (data as { error?: string })?.error ?? String(data));
    return data as T;
  }

  loginUrl(returnTo: string): string {
    return `${this.base}/auth/login?returnTo=${encodeURIComponent(returnTo)}`;
  }

  me = async () => {
    const r = await this.req<{ user: User | null }>('GET', '/api/me');
    if (r.user) rememberMentor(r.user.mentor);
    return r;
  };
  version = () => this.req<ServerVersion>('GET', '/api/version');
  logout = async () => {
    await this.req('POST', '/auth/logout');
    rememberMentor(false);
  };
  courses = () => this.req<CourseInfo[]>('GET', '/api/courses');
  projects = () => this.req<ProjectInfo[]>('GET', '/api/projects');

  /** Opens (cloning on first use) the project and starts its sandbox; `file` opens in VS Code once it's connected. */
  open = (course: string, start?: { file?: string; line?: number }) => this.req<OpenResult>('POST', `/api/workspaces/${course}/open`, start ?? {});
  /** The IDE tour: VS Code shows one of its parts (Tour.tsx `TourAction`, platform/server `TourAction`). */
  tour = (course: string, action: string, file?: string) => this.req('POST', `/api/workspaces/${course}/tour`, { action, file });
  /** Opens a file in VS Code at `find` (a lesson's TODO), if that's still in it. */
  show = async (course: string, file: string, find?: string): Promise<void> => {
    try {
      await this.req('POST', `/api/workspaces/${course}/show`, { file, find });
    } catch (e) {
      // The site can be newer than the server: before /show, /open was the way to open a file.
      if (!(e instanceof ApiError && e.status === 404 && e.message === 'Not Found')) throw e;
      await this.open(course, { file });
    }
  };
  tree = (course: string) => this.req<{ tree: TreeEntry[] }>('GET', `/api/workspaces/${course}/tree`);
  read = (course: string, path: string) =>
    this.req<{ content: string }>('GET', `/api/workspaces/${course}/file?path=${encodeURIComponent(path)}`);
  write = (course: string, path: string, content: string) =>
    this.req('PUT', `/api/workspaces/${course}/file`, { path, content });
  remove = (course: string, path: string) =>
    this.req('DELETE', `/api/workspaces/${course}/file?path=${encodeURIComponent(path)}`);
  checkpoint = (course: string, message?: string) =>
    this.req<{ status: string; committed: boolean; branch?: string }>('POST', `/api/workspaces/${course}/checkpoint`, { message });
  reset = (course: string, path: string, lesson: string) =>
    this.req<{ content: string }>('POST', `/api/workspaces/${course}/reset`, { path, lesson });
  status = (course: string) => this.req<WorkspaceStatus>('GET', `/api/workspaces/${course}/status`);
  dismissConflict = (course: string) => this.req('POST', `/api/workspaces/${course}/conflict/dismiss`);
  build = (course: string) => this.req<{ ok: boolean; diagnostics: Diagnostic[] }>('POST', `/api/workspaces/${course}/build`);
  startSim = (course: string) =>
    this.req<{ ok: boolean; diagnostics: Diagnostic[] }>('POST', `/api/workspaces/${course}/sim/start`);
  stopSim = (course: string) => this.req('POST', `/api/workspaces/${course}/sim/stop`);
  /** Check my lesson: runs that lesson's tests on the student's code. */
  checkLesson = (course: string, lesson: string) => this.req<LessonCheckResult>('POST', `/api/workspaces/${course}/check-lesson`, { lesson });
  /** The lessons whose check has passed (.frc190/progress.json). */
  progress = (course: string) => this.req<{ passed: string[] }>('GET', `/api/workspaces/${course}/progress`);
  applyToolchainUpdate = (course: string) => this.req('POST', `/api/workspaces/${course}/toolchain-update/apply`);

  wsUrl(path: string): string {
    return this.base.replace(/^http/, 'ws') + path;
  }
}
