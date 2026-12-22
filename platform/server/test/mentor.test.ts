import { describe, expect, it } from 'vitest';
import type { ActivityEvent } from '../src/activity.js';
import type { Course } from '../src/courses.js';
import { activeMinutes, activityGrid, courseStats, findStuck, lessonsAcross, parseProgress, summarize } from '../src/mentor.js';

const course: Course = {
  id: 'horse',
  title: 'Horse',
  templateRepo: 'Team-190/horse-training-template',
  studentRepoPrefix: 'horse-',
  lessons: [
    { id: '01-robot-mode', doc: 'training/horse/robot-mode', unit: 'Robot skeleton' },
    { id: '02-logging', doc: 'training/horse/logging', unit: 'Robot skeleton' },
  ],
};

const T0 = Date.parse('2026-12-20T18:00:00.000Z');
/** An event `min` minutes after T0. */
const ev = (min: number, e: Omit<ActivityEvent, 't'>): ActivityEvent => ({ t: new Date(T0 + min * 60_000).toISOString(), ...e });

const events: ActivityEvent[] = [
  ev(0, { src: 'server', type: 'signed-in', data: { name: 'Alice A', mentor: false } }),
  ev(0, { src: 'lesson', type: 'page', project: 'horse', lesson: '01-robot-mode', data: { path: '/training/horse/robot-mode' } }),
  ev(1, { src: 'editor', type: 'edit', project: 'horse', lesson: '01-robot-mode' }),
  ev(1.5, { src: 'editor', type: 'edit', project: 'horse', lesson: '01-robot-mode' }),
  ev(2, { src: 'server', type: 'build', project: 'horse', lesson: '01-robot-mode', data: { ok: false, diagnostics: [{ file: 'Robot.java', line: 3, severity: 'error', message: "';' expected" }] } }),
  ev(3, { src: 'lesson', type: 'toggle', project: 'horse', lesson: '01-robot-mode', data: { kind: 'hint', open: true } }),
  ev(4, { src: 'server', type: 'check', project: 'horse', lesson: '01-robot-mode', data: { lesson: '01-robot-mode', ok: false, tests: [{ name: 'enables', ok: false }] } }),
  ev(5, { src: 'server', type: 'check', project: 'horse', lesson: '01-robot-mode', data: { lesson: '01-robot-mode', ok: true, tests: [{ name: 'enables', ok: true }] } }),
  ev(6, { src: 'lesson', type: 'quiz', project: 'horse', lesson: '02-logging', data: { correct: false } }),
  // Not the student doing anything: no active minute.
  ev(30, { src: 'ide', type: 'visibility', project: 'horse', data: { visible: false } }),
];

describe('mentor summaries', () => {
  it('reads progress files, and tolerates broken ones', () => {
    expect(parseProgress('{"passed":{"01-robot-mode":"2026-12-20T18:05:00Z"}}')).toEqual({ '01-robot-mode': '2026-12-20T18:05:00Z' });
    expect(parseProgress('nope')).toEqual({});
    expect(parseProgress(undefined)).toEqual({});
  });

  it('counts active minutes once each, on the lesson that was open', () => {
    const m = activeMinutes(events);
    // Minutes 0..6, once each (two edits in minute 1); the visibility change doesn't count.
    expect(m.size).toBe(7);
    expect(m.get(Math.floor(T0 / 60_000) + 6)).toEqual({ project: 'horse', lesson: '02-logging' });
  });

  it('works out each lesson: time, checks, builds, hints, quizzes, errors', () => {
    const stats = courseStats(course, events, { '01-robot-mode': '2026-12-20T18:05:00.000Z' });
    expect(stats).toMatchObject({ passed: 1, total: 2, lastPassed: { lesson: '01-robot-mode' } });
    expect(stats.lessons[0]).toMatchObject({
      unit: 'Robot skeleton',
      activeMinutes: 6,
      checks: 2,
      failedChecks: 1,
      builds: 1,
      failedBuilds: 1,
      hints: 1,
      pageVisits: 1,
      topErrors: [{ message: "';' expected", count: 1 }],
      topFailingTests: [{ name: 'enables', count: 1 }],
    });
    expect(stats.lessons[1]).toMatchObject({ quizWrong: 1, activeMinutes: 1 });
  });

  it('flags a student stuck on failed checks, failed builds, or a long time on one lesson', () => {
    const now = T0 + 120 * 60_000;
    const fails = [1, 2, 3].map((i) => ev(i, { src: 'server', type: 'check', project: 'horse', data: { lesson: '02-logging', ok: false } }));
    const builds = [1, 2, 3, 4, 5].map((i) => ev(i, { src: 'server', type: 'build', project: 'xrp', data: { ok: false } }));
    const long = Array.from({ length: 61 }, (_, i) => ev(10 + i, { src: 'editor', type: 'edit', project: 'horse', lesson: '01-robot-mode' }));
    const stuck = findStuck([...fails, ...builds, ...long].sort((a, b) => a.t.localeCompare(b.t)), {}, now);
    expect(stuck.map((s) => s.reason)).toEqual([
      '3 failed checks in a row on 02 · logging',
      '5 failed builds in a row',
      '61 active minutes on 01 · robot mode in the last day without passing it',
    ]);
    // A pass afterwards clears it; a passed lesson isn't "a long time".
    const passed = [...fails, ev(4, { src: 'server', type: 'check', project: 'horse', data: { lesson: '02-logging', ok: true } })];
    expect(findStuck(passed, {}, now)).toEqual([]);
    expect(findStuck(long, { horse: { '01-robot-mode': 'x' } }, now)).toEqual([]);
  });

  it("summarizes a student for the overview, in the mentor's timezone", () => {
    const s = summarize({ login: 'alice', on: true, events, courses: [course], progress: { horse: { '01-robot-mode': 'x' } }, now: T0 + 60 * 60_000, tzOffset: 300 });
    expect(s).toMatchObject({
      name: 'Alice A',
      activeMinutesToday: 7,
      activeMinutesWeek: 7,
      builds: { total: 1, failed: 1 },
      checks: { total: 2, failed: 1 },
      current: { project: 'horse', lesson: '02-logging' },
      recentErrors: [{ message: "';' expected", file: 'Robot.java', line: 3 }],
    });
    expect(s.courses.map((c) => c.id)).toEqual(['horse']);
    // 18:00 UTC is 13:00 at UTC-5.
    const grid = activityGrid(events, T0 + 60_000, 300, 2);
    expect(grid[1].hours[13]).toBe(7);
  });

  it('puts every student together per lesson', () => {
    const a = summarize({ login: 'alice', on: false, events, courses: [course], progress: { horse: { '01-robot-mode': 'x' } }, now: T0 });
    const rows = [
      { login: 'alice', stats: a.courses[0], current: a.current },
      { login: 'bob', stats: undefined, current: undefined },
    ];
    const lessons = lessonsAcross(course, rows);
    expect(lessons[0]).toMatchObject({ started: 1, passed: 1, medianMinutes: 6, failedChecks: 1, hints: 1, current: [] });
    expect(lessons[1]).toMatchObject({ started: 1, passed: 0, quizWrong: 1, current: ['alice'] });
  });
});
