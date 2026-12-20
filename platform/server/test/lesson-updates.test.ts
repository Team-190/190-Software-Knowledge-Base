import { describe, expect, it } from 'vitest';
import {
  LESSON_STAMP_PATH,
  lessonBranch,
  parseLessonStamp,
  planLessonUpdate,
  updateLessonCourse,
  updateLessonRepo,
  type LessonHost,
  type LessonStamp,
  type Tree,
} from '../src/lesson-updates.js';
import type { ToolchainFile, UpdatePr } from '../src/toolchain-updates.js';

const tree = (o: Record<string, string>): Tree => new Map(Object.entries(o).map(([p, sha]) => [p, { sha, mode: '100644' }]));
const COMMIT = 'c0ffee'.padEnd(40, '0');
const TOOLCHAIN = new Set(['build.gradle', 'vendordeps/Phoenix6.json']);

/** The template now: Robot.java and Lesson test reworded, Old.java dropped, New.java added. */
const TEMPLATE = {
  commit: COMMIT,
  files: tree({ 'Robot.java': 'robot2', 'Drive.java': 'drive1', 'New.java': 'new1', 'LessonTest.java': 'test2', 'build.gradle': 'bg2', '.frc190/toolchain.json': 'st2' }),
  toolchainPaths: TOOLCHAIN,
};
/** What the repo was generated with. */
const ROOT = tree({ 'Robot.java': 'robot1', 'Drive.java': 'drive1', 'Old.java': 'old1', 'LessonTest.java': 'test1', 'build.gradle': 'bg1', '.frc190/toolchain.json': 'st1' });

describe('planLessonUpdate', () => {
  it('replaces only files the student has not changed', () => {
    // The student solved a TODO in Robot.java and edited Drive.java; LessonTest.java and Old.java are untouched.
    const student = tree({ 'Robot.java': 'robot-mine', 'Drive.java': 'drive-mine', 'Old.java': 'old1', 'LessonTest.java': 'test1', 'build.gradle': 'bg1', 'Mine.java': 'x' });
    const plan = planLessonUpdate(student, new Map([...ROOT].map(([p, e]) => [p, e.sha])), TEMPLATE);
    expect(plan.writes).toEqual(['LessonTest.java', 'New.java']);
    expect(plan.deletes).toEqual(['Old.java']);
    // Drive.java didn't change in the template: the student's edit isn't worth reporting.
    expect(plan.skipped).toEqual(['Robot.java']);
    // Toolchain and platform files belong to toolchain updates.
    expect(Object.keys(plan.stamp.files).sort()).toEqual(['Drive.java', 'LessonTest.java', 'New.java', 'Robot.java']);
    expect(plan.stamp.template).toBe(COMMIT);
  });

  it('has nothing to do for a repo already on the new files', () => {
    const plan = planLessonUpdate(TEMPLATE.files, new Map(), TEMPLATE);
    expect([plan.writes, plan.deletes, plan.skipped]).toEqual([[], [], []]);
  });

  it('leaves a new template file alone when the student made one at the same path', () => {
    const plan = planLessonUpdate(tree({ 'New.java': 'theirs' }), new Map(), { ...TEMPLATE, files: tree({ 'New.java': 'new1' }) });
    expect(plan.writes).toEqual([]);
    expect(plan.skipped).toEqual(['New.java']);
  });
});

describe('parseLessonStamp', () => {
  it('accepts a stamp and rejects anything else', () => {
    expect(parseLessonStamp(JSON.stringify({ template: 'a', files: { x: 'b' } }))).toEqual({ template: 'a', files: { x: 'b' } });
    expect(parseLessonStamp('{"template":1}')).toBeUndefined();
    expect(parseLessonStamp('nope')).toBeUndefined();
    expect(parseLessonStamp(undefined)).toBeUndefined();
  });
});

type Opened = { repo: string; branch: string; files: ToolchainFile[]; deletes: string[]; title: string; body: string };

function fakeHost(repos: Record<string, { main: Tree; root?: Tree; stamp?: LessonStamp; prs?: UpdatePr[] }>) {
  const opened: Opened[] = [];
  const closed: string[] = [];
  const host: LessonHost = {
    readTemplate: async () => TEMPLATE,
    listStudentRepoNames: async (prefix) => Object.keys(repos).filter((r) => r.startsWith(prefix)),
    readMain: async (r) => repos[r].main,
    readRootTree: async (r) => repos[r].root ?? ROOT,
    readLessonStamp: async (r) => repos[r].stamp,
    readBlob: async (_t, sha) => Buffer.from(`blob ${sha}`),
    listUpdatePrs: async (r) => repos[r].prs ?? [],
    closeUpdatePr: async (r, pr) => void closed.push(`${r}#${pr.number}`),
    openUpdatePr: async (repo, o) => {
      opened.push({ repo, ...o });
      return { number: 7, branch: o.branch, url: `https://github.com/Team-190/${repo}/pull/7`, title: o.title };
    },
    mergeUpdatePr: async () => {},
  };
  return { host, opened, closed };
}

const course = { id: 'horse', templateRepo: 'Team-190/horse-training-template', studentRepoPrefix: 'horse-' };
const pr = (number: number, branch: string): UpdatePr => ({ number, branch, url: `u${number}`, title: 't' });

describe('lesson-update PRs', () => {
  it('opens a PR with the new files and a stamp', async () => {
    const f = fakeHost({ 'horse-alice': { main: ROOT } });
    const r = await updateLessonRepo(f.host, course, 'horse-alice', TEMPLATE);
    expect(r.status).toBe('opened');
    const o = f.opened[0];
    expect(o.branch).toBe(lessonBranch(COMMIT));
    expect(o.files.map((x) => x.path)).toEqual(['LessonTest.java', 'New.java', 'Robot.java', LESSON_STAMP_PATH]);
    expect(o.files[0].content.toString()).toBe('blob test2');
    expect(o.deletes).toEqual(['Old.java']);
    expect(o.body).toContain('`Robot.java`');
    expect(JSON.parse(o.files[3].content.toString()).template).toBe(COMMIT);
  });

  it('starts from the last merged update, not the first commit', async () => {
    // Robot.java came from an earlier lesson update and is untouched since: it is not the student's edit.
    const stamp: LessonStamp = { template: 'old', files: { 'Robot.java': 'robotU', 'LessonTest.java': 'test2', 'Drive.java': 'drive1' } };
    const f = fakeHost({ 'horse-bob': { main: tree({ 'Robot.java': 'robotU', 'LessonTest.java': 'test2', 'Drive.java': 'drive1' }), stamp } });
    await updateLessonRepo(f.host, course, 'horse-bob', TEMPLATE);
    expect(f.opened[0].files.map((x) => x.path)).toEqual(['New.java', 'Robot.java', LESSON_STAMP_PATH]);
  });

  it('leaves toolchain PRs alone and replaces an older lesson PR', async () => {
    const f = fakeHost({ 'horse-cy': { main: ROOT, prs: [pr(3, 'toolchain-update/abcd1234'), pr(4, 'lesson-update/00000000')] } });
    const r = await updateLessonRepo(f.host, course, 'horse-cy', TEMPLATE);
    expect(r.status).toBe('opened');
    expect(f.closed).toEqual(['horse-cy#4']);
  });

  it('reports a waiting PR for the same template commit, unless asked to replace it', async () => {
    const same = pr(5, lessonBranch(COMMIT));
    const f = fakeHost({ 'horse-dee': { main: ROOT, prs: [same] } });
    expect((await updateLessonRepo(f.host, course, 'horse-dee', TEMPLATE)).status).toBe('pending');
    const r = await updateLessonRepo(f.host, course, 'horse-dee', TEMPLATE, { replace: true });
    expect(r.status).toBe('opened');
    expect(f.closed).toEqual(['horse-dee#5']);
  });

  it('closes a stale lesson PR when nothing is left to bring over', async () => {
    const f = fakeHost({ 'horse-eve': { main: TEMPLATE.files, prs: [pr(6, lessonBranch(COMMIT))] } });
    expect((await updateLessonRepo(f.host, course, 'horse-eve', TEMPLATE, { replace: true })).status).toBe('current');
    expect(f.closed).toEqual(['horse-eve#6']);
    expect(f.opened).toEqual([]);
  });

  it('previews a course without opening anything', async () => {
    const f = fakeHost({ 'horse-a': { main: ROOT }, 'horse-b': { main: TEMPLATE.files }, 'turnover-c': { main: ROOT } });
    const run = await updateLessonCourse(f.host, course, { dryRun: true });
    expect(run.results.map((r) => [r.repo, r.status])).toEqual([
      ['horse-a', 'would-open'],
      ['horse-b', 'current'],
    ]);
    expect(f.opened).toEqual([]);
  });
});
