import type { ActivityEvent } from './activity.js';
import type { Course } from './courses.js';

/**
 * What the mentors' page (/mentor) shows, worked out from each student's activity events
 * (activity.ts) and their progress files (.frc190/progress.json). Pure functions: server.ts reads
 * the events and files and passes them in.
 *
 * Event types, by source:
 * - server: signed-in, signed-out, session (online/offline lines), project-open, build, check,
 *   sim-start, sim-stop, sandbox, commit, pull, conflict, save-error, reset-file, update-applied
 * - editor (VS Code): active, edit, file-focus, save, problems, command, terminal, terminal-end,
 *   debug-start, debug-stop, editor-focus
 * - ide (the IDE page): ide-open, click, active, visibility, focus, tool-open, tool-close, view,
 *   robot-state, copy
 * - lesson (the lesson pane): page, page-leave, click, toggle, quiz, find-it, copy, show-in-code
 */

/** Passed lessons from a progress file: lesson id → when. */
export type Progress = Record<string, string>;

export function parseProgress(text: string | undefined): Progress {
  if (!text) return {};
  try {
    const p = JSON.parse(text) as { passed?: Record<string, string> };
    return p.passed && typeof p.passed === 'object' ? { ...p.passed } : {};
  } catch {
    return {};
  }
}

/** Events that are the system acting, not the student: they don't count as active time. */
const PASSIVE = new Set(['page-leave', 'visibility', 'editor-focus', 'focus', 'problems', 'terminal-end', 'debug-stop']);
const SERVER_ACTIVE = new Set(['build', 'check', 'sim-start', 'reset-file', 'update-applied']);

/** Did the student do something at this event (a minute with one counts as active)? */
export function isActive(e: ActivityEvent): boolean {
  if (e.src === 'server') return SERVER_ACTIVE.has(e.type);
  if (PASSIVE.has(e.type)) return false;
  return true;
}

const MINUTE = 60_000;
const minuteOf = (t: string) => Math.floor(Date.parse(t) / MINUTE);

/** Active minutes (Unix minute numbers), each with the project and lesson the student was on. */
export function activeMinutes(events: ActivityEvent[]): Map<number, { project?: string; lesson?: string }> {
  const out = new Map<number, { project?: string; lesson?: string }>();
  const lessonOf = new Map<string, string>();
  for (const e of events) {
    if (e.project && e.lesson) lessonOf.set(e.project, e.lesson);
    if (!isActive(e)) continue;
    const m = minuteOf(e.t);
    if (Number.isNaN(m)) continue;
    out.set(m, { project: e.project, lesson: e.lesson ?? (e.project ? lessonOf.get(e.project) : undefined) });
  }
  return out;
}

export type LessonStats = {
  id: string;
  title: string;
  unit?: string;
  passedAt?: string;
  /** Minutes active while this was the open lesson. */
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
  /** The compile errors seen most while on this lesson, most first. */
  topErrors: { message: string; count: number }[];
  /** The checks that failed most, by test name. */
  topFailingTests: { name: string; count: number }[];
};

export type CourseStats = { id: string; title: string; passed: number; total: number; lastPassed?: { lesson: string; at: string }; lessons: LessonStats[] };

export type Stuck = { project: string; lesson?: string; reason: string };

export type StudentSummary = {
  login: string;
  name?: string;
  on: boolean;
  lastActive?: string;
  firstSeen?: string;
  activeMinutesToday: number;
  activeMinutesWeek: number;
  activeMinutesTotal: number;
  builds: { total: number; failed: number };
  checks: { total: number; failed: number };
  sims: number;
  /** The project and lesson of their latest event that had one. */
  current?: { project: string; lesson?: string };
  stuck: Stuck[];
  /** Their latest compile errors (newest first). */
  recentErrors: { t: string; project?: string; file?: string; line?: number; message: string }[];
  courses: CourseStats[];
};

type Diag = { file?: string; line?: number; severity?: string; message?: string };
const diagsOf = (e: ActivityEvent): Diag[] => (Array.isArray(e.data?.diagnostics) ? (e.data.diagnostics as Diag[]) : []);
const errorsOf = (e: ActivityEvent) => diagsOf(e).filter((d) => d.severity === 'error' && typeof d.message === 'string');
/** A compile error without the student's own names in quotes, so the same mistake groups together. */
export const errorKey = (message: string) => message.split('\n')[0].replace(/\s+/g, ' ').trim().slice(0, 160);

function top<K extends string>(counts: Map<string, number>, key: K, n = 5): ({ [P in K]: string } & { count: number })[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([k, count]) => ({ [key]: k, count }) as { [P in K]: string } & { count: number });
}

/** "05-drive-gains" → "05 · drive gains". */
export function lessonTitle(id: string): string {
  const m = /^(\d+)-(.*)$/.exec(id);
  return m ? `${m[1]} · ${m[2].replace(/-/g, ' ')}` : id.replace(/-/g, ' ');
}

/**
 * Lesson-by-lesson numbers for one student in one course. `progress`: their passed lessons.
 */
export function courseStats(course: Course, events: ActivityEvent[], progress: Progress, minutes = activeMinutes(events)): CourseStats {
  const lessons = new Map<string, LessonStats & { errors: Map<string, number>; failing: Map<string, number> }>();
  for (const l of course.lessons) {
    lessons.set(l.id, {
      id: l.id,
      title: lessonTitle(l.id),
      unit: l.unit,
      passedAt: progress[l.id],
      activeMinutes: 0,
      checks: 0,
      failedChecks: 0,
      builds: 0,
      failedBuilds: 0,
      hints: 0,
      whys: 0,
      quizRight: 0,
      quizWrong: 0,
      findItRight: 0,
      findItWrong: 0,
      pageVisits: 0,
      topErrors: [],
      topFailingTests: [],
      errors: new Map(),
      failing: new Map(),
    });
  }
  for (const m of minutes.values()) {
    if (m.project === course.id && m.lesson) {
      const l = lessons.get(m.lesson);
      if (l) l.activeMinutes++;
    }
  }
  const lessonOfPath = new Map(course.lessons.map((l) => [`/${l.doc}`, l.id]));
  for (const e of events) {
    if (e.project !== course.id) continue;
    // A check names its lesson; anything else counts for the lesson that was open.
    const id = e.type === 'check' && typeof e.data?.lesson === 'string' ? e.data.lesson : e.lesson;
    const l = id ? lessons.get(id) : undefined;
    if (!l) continue;
    l.firstSeen ??= e.t;
    l.lastSeen = e.t;
    switch (e.type) {
      case 'check':
        l.checks++;
        if (!e.data?.ok) l.failedChecks++;
        for (const t of (e.data?.tests as { name?: string; ok?: boolean }[] | undefined) ?? []) {
          if (!t.ok && t.name) l.failing.set(t.name, (l.failing.get(t.name) ?? 0) + 1);
        }
        for (const d of errorsOf(e)) l.errors.set(errorKey(d.message!), (l.errors.get(errorKey(d.message!)) ?? 0) + 1);
        // A check that passed but isn't in the progress file yet (it's written right after).
        if (e.data?.ok && !l.passedAt) l.passedAt = e.t;
        break;
      case 'build':
        l.builds++;
        if (!e.data?.ok) l.failedBuilds++;
        for (const d of errorsOf(e)) l.errors.set(errorKey(d.message!), (l.errors.get(errorKey(d.message!)) ?? 0) + 1);
        break;
      case 'toggle':
        if (e.data?.open) {
          if (e.data.kind === 'hint') l.hints++;
          else if (e.data.kind === 'why') l.whys++;
        }
        break;
      case 'quiz':
        if (e.data?.correct) l.quizRight++;
        else l.quizWrong++;
        break;
      case 'find-it':
        if (e.data?.right) l.findItRight++;
        else l.findItWrong++;
        break;
      case 'page':
        if (typeof e.data?.path === 'string' && lessonOfPath.get(e.data.path.replace(/\/$/, '')) === l.id) l.pageVisits++;
        break;
    }
  }
  const out: LessonStats[] = [...lessons.values()].map(({ errors, failing, ...l }) => ({
    ...l,
    topErrors: top(errors, 'message'),
    topFailingTests: top(failing, 'name'),
  }));
  const passed = out.filter((l) => l.passedAt).sort((a, b) => a.passedAt!.localeCompare(b.passedAt!));
  const last = passed.at(-1);
  return {
    id: course.id,
    title: course.title,
    passed: passed.length,
    total: course.lessons.length,
    lastPassed: last && { lesson: last.id, at: last.passedAt! },
    lessons: out,
  };
}

/** Why a student may need a mentor now: repeated failures, or a long time on one lesson, in the last day. */
export function findStuck(events: ActivityEvent[], progress: Record<string, Progress>, now: number, minutes = activeMinutes(events)): Stuck[] {
  const since = new Date(now - 86_400_000).toISOString();
  const recent = events.filter((e) => e.t >= since);
  const out: Stuck[] = [];
  // Failed checks on one lesson since its last pass.
  const failed = new Map<string, number>();
  for (const e of recent) {
    if (e.type !== 'check' || !e.project || typeof e.data?.lesson !== 'string') continue;
    const key = `${e.project}\n${e.data.lesson}`;
    failed.set(key, e.data.ok ? 0 : (failed.get(key) ?? 0) + 1);
  }
  for (const [key, n] of failed) {
    if (n < 3) continue;
    const [project, lesson] = key.split('\n');
    out.push({ project, lesson, reason: `${n} failed checks in a row on ${lessonTitle(lesson)}` });
  }
  // Failed builds in a row, per project.
  const streak = new Map<string, number>();
  for (const e of recent) {
    if (e.type !== 'build' || !e.project) continue;
    streak.set(e.project, e.data?.ok ? 0 : (streak.get(e.project) ?? 0) + 1);
  }
  for (const [project, n] of streak) {
    if (n >= 5) out.push({ project, reason: `${n} failed builds in a row` });
  }
  // An hour or more today on a lesson that hasn't passed.
  const sinceMin = Math.floor((now - 86_400_000) / MINUTE);
  const onLesson = new Map<string, number>();
  for (const [m, at] of minutes) {
    if (m < sinceMin || !at.project || !at.lesson) continue;
    const key = `${at.project}\n${at.lesson}`;
    onLesson.set(key, (onLesson.get(key) ?? 0) + 1);
  }
  for (const [key, n] of onLesson) {
    const [project, lesson] = key.split('\n');
    if (n >= 60 && !progress[project]?.[lesson] && !out.some((s) => s.project === project && s.lesson === lesson)) {
      out.push({ project, lesson, reason: `${n} active minutes on ${lessonTitle(lesson)} in the last day without passing it` });
    }
  }
  return out;
}

/**
 * One student's row on the mentors' overview, and their lesson numbers. `tzOffset`: the mentor's
 * `Date.getTimezoneOffset()` (minutes), so "today" is their day. Courses listed are the ones the
 * student has started (any event or progress).
 */
export function summarize(o: {
  login: string;
  name?: string;
  on: boolean;
  events: ActivityEvent[];
  courses: Course[];
  progress: Record<string, Progress>;
  now: number;
  tzOffset?: number;
}): StudentSummary {
  const { events, now } = o;
  const minutes = activeMinutes(events);
  const tz = (o.tzOffset ?? 0) * MINUTE;
  const localDay = (ms: number) => Math.floor((ms - tz) / 86_400_000);
  const today = localDay(now);
  let activeToday = 0;
  let activeWeek = 0;
  for (const m of minutes.keys()) {
    const d = localDay(m * MINUTE);
    if (d === today) activeToday++;
    if (d > today - 7) activeWeek++;
  }
  let lastActive: string | undefined;
  let current: StudentSummary['current'];
  const builds = { total: 0, failed: 0 };
  const checks = { total: 0, failed: 0 };
  let sims = 0;
  let name = o.name;
  const recentErrors: StudentSummary['recentErrors'] = [];
  for (const e of events) {
    if (isActive(e)) lastActive = e.t;
    if (e.project && (e.lesson || !current || current.project !== e.project)) current = { project: e.project, lesson: e.lesson ?? (current?.project === e.project ? current.lesson : undefined) };
    if (e.type === 'build') {
      builds.total++;
      if (!e.data?.ok) builds.failed++;
    } else if (e.type === 'check') {
      checks.total++;
      if (!e.data?.ok) checks.failed++;
    } else if (e.type === 'sim-start') sims++;
    else if (e.type === 'signed-in' && typeof e.data?.name === 'string') name = e.data.name;
  }
  for (let i = events.length - 1; i >= 0 && recentErrors.length < 5; i--) {
    const e = events[i];
    if (e.type !== 'build' && e.type !== 'check') continue;
    for (const d of errorsOf(e)) {
      if (recentErrors.length >= 5) break;
      recentErrors.push({ t: e.t, project: e.project, file: d.file, line: d.line, message: d.message! });
    }
  }
  const started = new Set([...events.map((e) => e.project).filter(Boolean), ...Object.keys(o.progress).filter((c) => Object.keys(o.progress[c]).length)]);
  return {
    login: o.login,
    name,
    on: o.on,
    lastActive,
    firstSeen: events[0]?.t,
    activeMinutesToday: activeToday,
    activeMinutesWeek: activeWeek,
    activeMinutesTotal: minutes.size,
    builds,
    checks,
    sims,
    current,
    stuck: findStuck(events, o.progress, now, minutes),
    recentErrors,
    courses: o.courses.filter((c) => started.has(c.id)).map((c) => courseStats(c, events, o.progress[c.id] ?? {}, minutes)),
  };
}

/** Active minutes per local hour of the day for each of the last `days` days (oldest first), for the heatmap. */
export function activityGrid(events: ActivityEvent[], now: number, tzOffset = 0, days = 28): { day: string; hours: number[] }[] {
  const tz = tzOffset * MINUTE;
  const today = Math.floor((now - tz) / 86_400_000);
  const grid = Array.from({ length: days }, (_, i) => ({ day: new Date((today - days + 1 + i) * 86_400_000).toISOString().slice(0, 10), hours: new Array<number>(24).fill(0) }));
  for (const m of activeMinutes(events).keys()) {
    const local = m * MINUTE - tz;
    const d = Math.floor(local / 86_400_000) - (today - days + 1);
    if (d < 0 || d >= days) continue;
    grid[d].hours[Math.floor((local % 86_400_000) / 3_600_000)]++;
  }
  return grid;
}

export type LessonAcross = {
  id: string;
  title: string;
  unit?: string;
  started: number;
  passed: number;
  /** Median active minutes, over the students who started it. */
  medianMinutes: number;
  failedChecks: number;
  hints: number;
  quizWrong: number;
  /** Students on it now (their current lesson), by login. */
  current: string[];
  topErrors: { message: string; count: number }[];
  topFailingTests: { name: string; count: number }[];
};

/** "Where do students get stuck": each lesson of a course across every student. */
export function lessonsAcross(course: Course, students: { login: string; stats?: CourseStats; current?: StudentSummary['current'] }[]): LessonAcross[] {
  return course.lessons.map((l) => {
    const rows = students.map((s) => ({ login: s.login, l: s.stats?.lessons.find((x) => x.id === l.id), current: s.current }));
    const started = rows.filter((r) => r.l && (r.l.firstSeen || r.l.passedAt));
    const mins = started.map((r) => r.l!.activeMinutes).sort((a, b) => a - b);
    const errors = new Map<string, number>();
    const failing = new Map<string, number>();
    for (const r of started) {
      for (const e of r.l!.topErrors) errors.set(e.message, (errors.get(e.message) ?? 0) + e.count);
      for (const t of r.l!.topFailingTests) failing.set(t.name, (failing.get(t.name) ?? 0) + t.count);
    }
    const sum = (f: (x: LessonStats) => number) => started.reduce((n, r) => n + f(r.l!), 0);
    return {
      id: l.id,
      title: lessonTitle(l.id),
      unit: l.unit,
      started: started.length,
      passed: started.filter((r) => r.l!.passedAt).length,
      medianMinutes: mins.length ? mins[Math.floor(mins.length / 2)] : 0,
      failedChecks: sum((x) => x.failedChecks),
      hints: sum((x) => x.hints),
      quizWrong: sum((x) => x.quizWrong),
      current: rows.filter((r) => r.current?.project === course.id && r.current.lesson === l.id).map((r) => r.login),
      topErrors: top(errors, 'message'),
      topFailingTests: top(failing, 'name'),
    };
  });
}
