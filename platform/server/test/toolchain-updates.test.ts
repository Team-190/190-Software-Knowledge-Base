import { describe, expect, it } from 'vitest';
import {
  STAMP_PATH,
  prBody,
  prTitle,
  updateCourse,
  updateRepo,
  versionRows,
  type Stamp,
  type ToolchainFile,
  type ToolchainHost,
  type UpdatePr,
} from '../src/toolchain-updates.js';

const stamp = (fingerprint: string, wpilib: string, extra: Partial<Stamp> = {}): Stamp => ({
  fingerprint,
  wpilib,
  java: 25,
  gradle: '9.4.1',
  gompeilib: 'abc',
  vendordeps: { Phoenix6: '26.1', AdvantageKit: '27.0' },
  ...extra,
});

const NEW = stamp('b'.repeat(64), '2027.0.0-alpha-8', { vendordeps: { Phoenix6: '26.2', AdvantageKit: '27.0' } });
const OLD = stamp('a'.repeat(64), '2027.0.0-alpha-7');
const file = (p: string, text = p): ToolchainFile => ({ path: p, mode: p === 'gradlew' ? '100755' : '100644', content: Buffer.from(text) });
const FILES = [file('build.gradle'), file('gradlew'), file('vendordeps/Phoenix6.json'), file('vendordeps/AdvantageKit.json'), file(STAMP_PATH, JSON.stringify(NEW))];

type Opened = { repo: string; branch: string; files: ToolchainFile[]; deletes: string[]; title: string; body: string };

/** In-memory ToolchainHost: repo -> stamp, vendordeps paths and open PRs. */
function fakeHost(repos: Record<string, { stamp?: Stamp; vendordeps?: string[]; prs?: UpdatePr[]; fail?: number }>, template = true) {
  const opened: Opened[] = [];
  const closed: string[] = [];
  const failIf = (repo: string) => {
    const status = repos[repo].fail;
    if (status) throw Object.assign(new Error('boom'), { status });
  };
  const host: ToolchainHost = {
    readToolchainBranch: async () => (template ? { stamp: NEW, files: FILES } : undefined),
    listStudentRepoNames: async (prefix) => Object.keys(repos).filter((r) => r.startsWith(prefix)),
    readStamp: async (r) => (failIf(r), repos[r].stamp),
    listPaths: async (r) => repos[r].vendordeps ?? [],
    listUpdatePrs: async (r) => repos[r].prs ?? [],
    closeUpdatePr: async (r, pr) => void closed.push(`${r}#${pr.number}`),
    openUpdatePr: async (repo, o) => {
      opened.push({ repo, ...o });
      return { number: 9, branch: o.branch, url: `https://github.com/Team-190/${repo}/pull/9`, title: o.title };
    },
    mergeUpdatePr: async () => {},
  };
  return { host, opened, closed };
}

const target = { stamp: NEW, files: FILES };

describe('toolchain-update PRs', () => {
  it('leaves a current repo alone', async () => {
    const f = fakeHost({ 'horse-alice': { stamp: NEW } });
    expect(await updateRepo(f.host, 'horse-alice', target)).toEqual({ repo: 'horse-alice', status: 'current' });
    expect(f.opened).toEqual([]);
  });

  it('opens a PR with only toolchain files, removing vendordeps the course dropped', async () => {
    const f = fakeHost({ 'horse-alice': { stamp: OLD, vendordeps: ['vendordeps/Phoenix6.json', 'vendordeps/Old.json', 'vendordeps/README.md'] } });
    const r = await updateRepo(f.host, 'horse-alice', target);
    expect(r.status).toBe('opened');
    const pr = f.opened[0];
    expect(pr.branch).toBe('toolchain-update/bbbbbbbb');
    expect(pr.files.map((x) => x.path).every((p) => !p.startsWith('src/'))).toBe(true);
    expect(pr.deletes).toEqual(['vendordeps/Old.json']);
    expect(pr.title).toBe('Update toolchain: WPILib 2027.0.0-alpha-7 → 2027.0.0-alpha-8');
    expect(pr.body).toContain('| Phoenix6 | 26.1 | 26.2 |');
    expect(pr.body).not.toContain('| AdvantageKit |');
  });

  it('skips a repo whose PR for this toolchain is already open', async () => {
    const pr = { number: 3, branch: 'toolchain-update/bbbbbbbb', url: 'u', title: 't' };
    const f = fakeHost({ 'horse-alice': { stamp: OLD, prs: [pr] } });
    expect(await updateRepo(f.host, 'horse-alice', target)).toMatchObject({ status: 'pending', pr: 'u' });
    expect(f.opened).toEqual([]);
  });

  it('closes an older update PR before opening the new one', async () => {
    const f = fakeHost({ 'horse-alice': { stamp: OLD, prs: [{ number: 2, branch: 'toolchain-update/cccccccc', url: 'u', title: 't' }] } });
    await updateRepo(f.host, 'horse-alice', target);
    expect(f.closed).toEqual(['horse-alice#2']);
    expect(f.opened).toHaveLength(1);
  });

  it('treats an unstamped repo as outdated and lists every version', async () => {
    const f = fakeHost({ 'horse-bob': {} });
    await updateRepo(f.host, 'horse-bob', target);
    expect(f.opened[0].title).toBe('Update toolchain (WPILib 2027.0.0-alpha-8)');
    expect(versionRows(undefined, NEW).map((r) => r[0])).toContain('AdvantageKit');
  });

  it('does nothing on a dry run', async () => {
    const f = fakeHost({ 'horse-alice': { stamp: OLD } });
    expect((await updateRepo(f.host, 'horse-alice', target, true)).status).toBe('would-open');
    expect(f.opened).toEqual([]);
  });

  it('explains a missing pull-request permission and keeps going', async () => {
    const f = fakeHost({ 'horse-alice': { fail: 403 }, 'horse-bob': { stamp: OLD } });
    const run = await updateCourse(f.host, { id: 'horse', templateRepo: 'Team-190/horse-training-template', studentRepoPrefix: 'horse-' });
    expect(run.results[0]).toMatchObject({ repo: 'horse-alice', status: 'error' });
    expect(run.results[0].error).toContain('Pull requests');
    expect(run.results[1].status).toBe('opened');
  });

  it('notes a template that has no toolchain branch yet', async () => {
    const f = fakeHost({ 'horse-alice': { stamp: OLD } }, false);
    const run = await updateCourse(f.host, { id: 'horse', templateRepo: 'T/t', studentRepoPrefix: 'horse-' });
    expect(run.note).toContain('no toolchain branch');
    expect(run.results).toEqual([]);
  });

  it('only matches repos with the course prefix', async () => {
    const f = fakeHost({ 'horse-alice': { stamp: OLD }, 'xrp-alice': { stamp: OLD } });
    const run = await updateCourse(f.host, { id: 'horse', templateRepo: 'T/t', studentRepoPrefix: 'horse-' });
    expect(run.results.map((r) => r.repo)).toEqual(['horse-alice']);
  });

  it('titles a GompeiLib-only bump generically', () => {
    expect(prTitle(OLD, { ...OLD, fingerprint: 'c'.repeat(64), gompeilib: 'def' })).toBe('Update toolchain (WPILib 2027.0.0-alpha-7)');
    expect(prBody(OLD, { ...OLD, gompeilib: 'def' }, [], [])).toContain('| GompeiLib | abc | def |');
  });
});
