import { describe, expect, it } from 'vitest';
import type { Snapshots } from '../src/template-source.js';
import {
  SOURCE_PATH,
  blobSha,
  mergeText,
  parseSource,
  sourceText,
  updateRepo,
  type Tree,
  type UpdateFile,
  type UpdateHost,
  type UpdatePr,
} from '../src/updates.js';

const OLD = 'a'.repeat(40);
const NEW = 'b'.repeat(40);
const B = (s: string) => Buffer.from(s);

/** Snapshots by commit: the lesson start and the finished code of one course. */
function fakeSnapshots(by: Record<string, Record<string, Record<string, string>>>): Snapshots {
  return {
    async snapshot(commit, _course, name) {
      const files = by[commit]?.[name];
      if (!files) throw new Error(`no ${name} at ${commit}`);
      return new Map(Object.entries(files).map(([k, v]) => [k, B(v)]));
    },
    isPublished: async (c) => c === OLD || c === NEW,
  };
}

/** A student repo on "GitHub": its main, and the PRs opened on it. */
function fakeHost(main: Record<string, string>) {
  const blobs = new Map<string, Buffer>();
  const tree: Tree = new Map();
  for (const [p, c] of Object.entries(main)) {
    const sha = blobSha(B(c));
    blobs.set(sha, B(c));
    tree.set(p, { sha, mode: '100644' });
  }
  const opened: { branch: string; files: UpdateFile[]; deletes: string[]; body: string }[] = [];
  const open: UpdatePr[] = [];
  const closed: UpdatePr[] = [];
  const host: UpdateHost = {
    listStudentRepoNames: async () => ['student-alice'],
    readMain: async () => tree,
    readBlob: async (_r, sha) => blobs.get(sha)!,
    listUpdatePrs: async () => [...open],
    closeUpdatePr: async (_r, pr) => {
      closed.push(pr);
      open.splice(open.indexOf(pr), 1);
    },
    openUpdatePr: async (_r, o) => {
      opened.push(o);
      const pr = { number: opened.length, branch: o.branch, url: `pr/${opened.length}`, title: o.title };
      open.push(pr);
      return pr;
    },
    mergeUpdatePr: async () => {},
  };
  return { host, opened, open, closed };
}

const src = (commit: string) => sourceText({ course: 'xrp', lesson: '02-drive', commit });

describe('update PRs', () => {
  const snaps = fakeSnapshots({
    [OLD]: {
      '02-drive-start': {
        'build.gradle': 'wpilib 1\n',
        'Robot.java': 'class Robot {\n  // TODO drive\n}\n',
        'Drive.java': 'a\nb\nc\nd\ne\nf\n',
        'Old.java': 'gone soon\n',
        'Mine.java': 'stays\n',
      },
      final: { 'Robot.java': 'class Robot { drive(); }\n' },
    },
    [NEW]: {
      '02-drive-start': {
        'build.gradle': 'wpilib 2\n',
        'Robot.java': 'class Robot {\n  // TODO drive the robot\n}\n',
        'Drive.java': 'a\nb\nc\nd\ne\nF\n',
        'New.java': 'new file\n',
        'Mine.java': 'stays\n',
      },
      final: { 'Robot.java': 'class Robot { driveRobot(); }\n' },
    },
  });

  it('takes the new version of files the student never changed, merges the rest, and keeps their lines where both changed', async () => {
    const { host, opened } = fakeHost({
      'xrp/build.gradle': 'wpilib 1\n', // untouched: updated
      'xrp/Robot.java': 'class Robot {\n  drive();\n}\n', // the student's answer overlaps the lesson's change: kept
      'xrp/Drive.java': 'A\nb\nc\nd\ne\nf\n', // changed elsewhere: merged
      'xrp/Old.java': 'gone soon\n', // untouched and dropped by the lessons: deleted
      'xrp/Mine.java': 'stays\n',
      [`xrp/${SOURCE_PATH}`]: src(OLD),
      [`horse/${SOURCE_PATH}`]: sourceText({ course: 'horse', lesson: '01-x', commit: NEW }), // current already
    });
    const r = await updateRepo(host, snaps, 'student-alice', NEW);
    expect(r.status).toBe('opened');
    expect(opened).toHaveLength(1);
    const files = new Map(opened[0].files.map((f) => [f.path, f.content.toString()]));
    expect(files.get('xrp/build.gradle')).toBe('wpilib 2\n');
    expect(files.get('xrp/Drive.java')).toBe('A\nb\nc\nd\ne\nF\n');
    expect(files.get('xrp/New.java')).toBe('new file\n');
    expect(files.has('xrp/Robot.java')).toBe(false); // nothing to merge in: the student's file stays as it is
    expect(files.has('xrp/Mine.java')).toBe(false);
    expect(parseSource(files.get(`xrp/${SOURCE_PATH}`))).toMatchObject({ course: 'xrp', lesson: '02-drive', commit: NEW });
    expect([...files.keys()].some((p) => p.startsWith('horse/'))).toBe(false);
    expect(opened[0].deletes).toEqual(['xrp/Old.java']);
    expect(opened[0].branch).toBe(`update/${NEW.slice(0, 12)}`);
    // The body points at the file where the student's lines were kept, with both diffs.
    expect(opened[0].body).toContain('`xrp/Robot.java`');
    expect(opened[0].body).toContain('+  // TODO drive the robot');
    expect(opened[0].body).toContain('+class Robot { driveRobot(); }');
    expect(r.courses).toEqual([{ course: 'xrp', from: OLD.slice(0, 12), updated: 4, kept: ['xrp/Robot.java'] }]);
  });

  it('keeps a file the student deleted deleted, and one they changed that the lessons dropped', async () => {
    const { host, opened } = fakeHost({
      'xrp/build.gradle': 'wpilib 1\n',
      'xrp/Robot.java': 'class Robot {\n  // TODO drive\n}\n',
      'xrp/Old.java': 'my changes\n',
      'xrp/Mine.java': 'stays\n',
      [`xrp/${SOURCE_PATH}`]: src(OLD),
    });
    const r = await updateRepo(host, snaps, 'student-alice', NEW);
    const paths = opened[0].files.map((f) => f.path);
    expect(paths).not.toContain('xrp/Drive.java');
    expect(opened[0].deletes).toEqual([]);
    expect(r.courses?.[0].kept.sort()).toEqual(['xrp/Drive.java', 'xrp/Old.java']);
  });

  it('opens nothing for a repo that is current, and closes PRs left from older kinds', async () => {
    const { host, opened, open, closed } = fakeHost({ [`xrp/${SOURCE_PATH}`]: src(NEW) });
    open.push({ number: 3, branch: 'toolchain-update/abc', url: 'pr/3', title: 'Update toolchain' });
    const r = await updateRepo(host, snaps, 'student-alice', NEW);
    expect(r.status).toBe('current');
    expect(opened).toHaveLength(0);
    expect(closed.map((p) => p.number)).toEqual([3]);
  });

  it('leaves an open PR for the same commit alone unless asked to work it out again', async () => {
    const { host, opened } = fakeHost({ 'xrp/build.gradle': 'wpilib 1\n', [`xrp/${SOURCE_PATH}`]: src(OLD) });
    expect((await updateRepo(host, snaps, 'student-alice', NEW)).status).toBe('opened');
    expect((await updateRepo(host, snaps, 'student-alice', NEW)).status).toBe('pending');
    expect((await updateRepo(host, snaps, 'student-alice', NEW, { replace: true })).status).toBe('opened');
    expect(opened).toHaveLength(2);
  });

  it("refuses a commit that isn't on training-templates' main (a student can edit source.json)", async () => {
    const { host, opened } = fakeHost({ [`xrp/${SOURCE_PATH}`]: src('c'.repeat(40)) });
    const r = await updateRepo(host, snaps, 'student-alice', NEW);
    expect(r.status).toBe('error');
    expect(r.error).toContain("isn't on training-templates' main");
    expect(opened).toHaveLength(0);
  });

  it('previews without opening anything', async () => {
    const { host, opened } = fakeHost({ 'xrp/build.gradle': 'wpilib 1\n', [`xrp/${SOURCE_PATH}`]: src(OLD) });
    const r = await updateRepo(host, snaps, 'student-alice', NEW, { dryRun: true });
    expect(r.status).toBe('would-open');
    expect(opened).toHaveLength(0);
  });
});

describe('mergeText', () => {
  it('merges changes in different places and keeps ours where they overlap', async () => {
    expect((await mergeText(B('X\n2\n3\n4\n5\n'), B('1\n2\n3\n4\n5\n'), B('1\n2\n3\n4\nY\n'))).text.toString()).toBe('X\n2\n3\n4\nY\n');
    const kept = await mergeText(B('mine\n'), B('base\n'), B('theirs\n'));
    expect(kept).toEqual({ text: B('mine\n'), conflicts: 1 });
  });
});
