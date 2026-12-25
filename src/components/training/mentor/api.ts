import { Api } from '../ide/api';

/** The shapes platform/server/src/mentor.ts returns (kept by hand: the site doesn't import the server). */
export type ActivityEvent = {
  t: string;
  src: 'server' | 'editor' | 'ide' | 'lesson';
  type: string;
  project?: string;
  lesson?: string;
  data?: Record<string, unknown>;
};

export type LessonStats = {
  id: string;
  title: string;
  unit?: string;
  passedAt?: string;
  activeMinutes: number;
  checks: number;
  failedChecks: number;
  builds: number;
  failedBuilds: number;
  hints: number;
  whys: number;
  quizRight: number;
  quizWrong: number;
  findItRight: number;
  findItWrong: number;
  pageVisits: number;
  firstSeen?: string;
  lastSeen?: string;
  topErrors: { message: string; count: number }[];
  topFailingTests: { name: string; count: number }[];
};

export type CourseStats = { id: string; title: string; passed: number; total: number; lastPassed?: { lesson: string; at: string }; lessons?: LessonStats[] };
export type Stuck = { project: string; lesson?: string; reason: string };

export type StudentSummary = {
  login: string;
  name?: string;
  on: boolean;
  mentor: boolean;
  lastActive?: string;
  firstSeen?: string;
  activeMinutesToday: number;
  activeMinutesWeek: number;
  activeMinutesTotal: number;
  builds: { total: number; failed: number };
  checks: { total: number; failed: number };
  sims: number;
  current?: { project: string; lesson?: string };
  stuck: Stuck[];
  recentErrors: { t: string; project?: string; file?: string; line?: number; message: string }[];
  courses: CourseStats[];
};

export type Overview = {
  students: (StudentSummary & { repos: { course: string; pushedAt: string | null; url: string }[] })[];
  courses: { id: string; title: string; lessons: number }[];
  projects: { id: string; title: string; kind: 'course' | 'team' }[];
};

export type StudentDetail = StudentSummary & {
  grid: { day: string; hours: number[] }[];
  presence?: { ip?: string; since: number; lastSeen: number; active: boolean; projects: string[]; connections: number };
  repos: { course: string; pushedAt: string | null; url: string }[];
  snapshotProjects: string[];
  eventCount: number;
};

export type LessonAcross = {
  id: string;
  title: string;
  unit?: string;
  started: number;
  passed: number;
  medianMinutes: number;
  failedChecks: number;
  hints: number;
  quizWrong: number;
  current: string[];
  topErrors: { message: string; count: number }[];
  topFailingTests: { name: string; count: number }[];
};

export type Snapshot = { t: string; path: string; content: string };

const tz = () => new Date().getTimezoneOffset();
const q = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  return p.toString();
};

/** The mentors' endpoints (platform/server: /api/mentor/*). */
export class MentorApi {
  constructor(readonly api: Api) {}

  private get<T>(path: string): Promise<T> {
    return fetch(`${this.api.base}${path}`, { credentials: 'include' }).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error((data as { error?: string }).error ?? r.statusText), { status: r.status });
      return data as T;
    });
  }

  overview = () => this.get<Overview>(`/api/mentor/overview?${q({ tz: tz() })}`);
  student = (login: string) => this.get<StudentDetail>(`/api/mentor/students/${login}?${q({ tz: tz() })}`);
  events = (login: string, o: { before?: string; type?: string; src?: string; project?: string; limit?: number } = {}) =>
    this.get<{ events: ActivityEvent[] }>(`/api/mentor/students/${login}/events?${q(o)}`);
  files = (login: string, project: string) => this.get<{ files: { path: string; count: number; first: string; last: string }[] }>(`/api/mentor/students/${login}/files?${q({ project })}`);
  history = (login: string, project: string, path: string) => this.get<{ snapshots: Snapshot[] }>(`/api/mentor/students/${login}/files/history?${q({ project, path })}`);
  log = (login: string) => this.get<{ lines: string[] }>(`/api/mentor/students/${login}/log?lines=5000`);
  exportUrl = (login: string) => `${this.api.base}/api/mentor/students/${login}/export`;
  /** Deletes what was recorded about a student. `confirm`: their login, as the mentor typed it. */
  forget = async (login: string, confirm: string): Promise<void> => {
    const r = await fetch(`${this.api.base}/api/mentor/students/${login}/activity`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm }),
    });
    if (r.ok) return;
    const data = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? r.statusText);
  };
  lessons = (course: string) => this.get<{ course: { id: string; title: string }; lessons: LessonAcross[] }>(`/api/mentor/lessons?${q({ course })}`);
  liveUrl = (login?: string) => this.api.wsUrl(`/api/mentor/live${login ? `?login=${login}` : ''}`);
}

/** "3 min ago", "2 h ago", "Dec 18". */
export function ago(iso?: string, now = Date.now()): string {
  if (!iso) return 'never';
  const ms = now - Date.parse(iso);
  if (ms < 60_000) return 'just now';
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)} min ago`;
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)} h ago`;
  if (ms < 7 * 86_400_000) return `${Math.floor(ms / 86_400_000)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** 75 → "1 h 15 min". */
export function minutes(n: number): string {
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  return n % 60 ? `${h} h ${n % 60} min` : `${h} h`;
}

export const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
