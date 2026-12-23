/**
 * Update PRs: bring every course folder in a student's repo up to the latest published
 * training-templates commit, without touching the student's own work.
 *
 * Each folder records where it came from in `.frc190/source.json` ({ course, lesson, commit }): the
 * training-templates commit and the lesson whose start it was laid down at. For a folder on an older
 * commit, per file:
 *   base   = that lesson's snapshot at the folder's commit (what the student started from)
 *   target = the same snapshot at the latest commit
 *   ours   = the file on the student's main
 * A file the student never changed takes the target. A file both changed is three-way merged;
 * where a change overlaps the student's own edits, the student's lines are kept and the PR shows
 * what changed there instead. One PR per repo covers every course folder that moved, plus each
 * folder's new source.json. This one PR covers build files, libraries, lesson stubs and tests.
 */

import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Snapshots } from './template-source.js';

export const SOURCE_PATH = '.frc190/source.json';
/** Files in a course folder the server owns: never merged. */
const SERVER_OWNED = new Set([SOURCE_PATH, '.frc190/progress.json']);
export const UPDATE_BRANCH_PREFIX = 'update/';
/** Branch prefixes of the PRs older servers opened (toolchain and lesson updates): closed when a new one opens. */
const OLD_BRANCH_PREFIXES = ['toolchain-update/', 'lesson-update/'];
export const UPDATE_PR_TITLE = 'Update your training courses';

export type Source = { course: string; lesson: string; commit: string };
/** path -> git blob SHA. Equal SHAs mean equal content. */
export type Tree = Map<string, { sha: string; mode: string }>;
export type UpdateFile = { path: string; mode: '100644' | '100755'; content: Buffer };
export type UpdatePr = { number: number; branch: string; url: string; title: string };

/** What update PRs need from GitHub; github.ts implements it with the App's token. */
export interface UpdateHost {
  /** Names (without org) of the org's student repos starting with prefix. */
  listStudentRepoNames(prefix: string): Promise<string[]>;
  /** The files on the repo's main (a repo name in the org, or owner/name). */
  readMain(repo: string): Promise<Tree>;
  /** A blob's bytes. */
  readBlob(repo: string, sha: string): Promise<Buffer>;
  /** Open update PRs the server made (this kind and the older kinds). */
  listUpdatePrs(repo: string): Promise<UpdatePr[]>;
  closeUpdatePr(repo: string, pr: UpdatePr): Promise<void>;
  /** Commits files (and deletions) on top of main to `branch` and opens a PR into main. */
  openUpdatePr(repo: string, o: { branch: string; files: UpdateFile[]; deletes: string[]; title: string; body: string }): Promise<UpdatePr>;
  mergeUpdatePr(repo: string, pr: UpdatePr): Promise<void>;
}

export type RepoResult = {
  repo: string;
  status: 'current' | 'opened' | 'pending' | 'error' | 'would-open';
  pr?: string;
  error?: string;
  /** Per course folder that moved: files updated, and the ones where the student's lines were kept. */
  courses?: { course: string; from: string; updated: number; kept: string[] }[];
};
export type UpdateRun = { at: string; commit?: string; note?: string; results: RepoResult[] };

export function describeError(err: unknown): string {
  const e = err as { status?: number; message?: string };
  return e?.status ? `GitHub ${e.status}: ${e.message ?? ''}`.trim() : String(e?.message ?? err);
}

export function parseSource(text: string | undefined): Source | undefined {
  if (!text) return undefined;
  try {
    const s = JSON.parse(text) as Source;
    return typeof s.commit === 'string' && typeof s.lesson === 'string' ? s : undefined;
  } catch {
    return undefined;
  }
}

export function sourceText(s: Source): string {
  // The same text the tooling writes (training-templates scripts/training.mjs sourceStamp).
  return (
    JSON.stringify(
      {
        $comment:
          'Written by the training tooling. The training server compares this with the latest Team-190/training-templates commit and opens an update PR on your repo when your lessons, build files or libraries change.',
        course: s.course,
        lesson: s.lesson,
        commit: s.commit,
      },
      null,
      2,
    ) + '\n'
  );
}

/** git's blob id of some content (what a tree entry's sha is). */
export function blobSha(content: Buffer): string {
  return crypto.createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
}

const isText = (b: Buffer) => !b.subarray(0, 8000).includes(0);

/** git merge-file: { text, conflicts } with the student's side kept where the two overlap. */
export async function mergeText(ours: Buffer, base: Buffer, theirs: Buffer): Promise<{ text: Buffer; conflicts: number }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'frc190-merge-'));
  try {
    const [o, b, t] = ['ours', 'base', 'theirs'].map((n) => path.join(dir, n));
    await Promise.all([fs.writeFile(o, ours), fs.writeFile(b, base), fs.writeFile(t, theirs)]);
    const run = (args: string[]) =>
      new Promise<{ code: number; out: Buffer }>((resolve, reject) =>
        execFile('git', ['merge-file', '-p', ...args, o, b, t], { encoding: 'buffer', maxBuffer: 64 << 20 }, (err, stdout) => {
          const code = err ? Number((err as { code?: unknown }).code) : 0;
          if (err && !(code > 0)) reject(err);
          else resolve({ code, out: stdout });
        }),
      );
    const plain = await run([]);
    if (plain.code === 0) return { text: plain.out, conflicts: 0 };
    const kept = await run(['--ours']);
    return { text: kept.out, conflicts: plain.code };
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

/** A unified diff of one file between two versions, for the PR body. */
export async function unifiedDiff(rel: string, a: Buffer | undefined, b: Buffer | undefined): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'frc190-diff-'));
  try {
    const fa = path.join(dir, 'a');
    const fb = path.join(dir, 'b');
    await Promise.all([fs.writeFile(fa, a ?? ''), fs.writeFile(fb, b ?? '')]);
    const out = await new Promise<string>((resolve) =>
      execFile('git', ['diff', '--no-index', '--no-color', '-U2', fa, fb], { maxBuffer: 16 << 20 }, (_err, stdout) => resolve(String(stdout))),
    );
    return out
      .split('\n')
      .filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l))
      .join('\n')
      .trim()
      .replace(/^/, `--- ${rel}\n+++ ${rel}\n`);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

type FolderPlan = {
  course: string;
  from: Source;
  writes: UpdateFile[];
  deletes: string[];
  /** Files where the student's lines were kept: what changed there (lesson start and finished code). */
  kept: { path: string; why: string; diff?: string; solution?: string }[];
};

/** Works out one course folder's update. Paths in the result are repo paths (`<folder>/...`). */
export async function planFolder(
  snaps: Snapshots,
  readOurs: (sha: string) => Promise<Buffer>,
  student: Tree,
  folder: string,
  from: Source,
  latest: string,
): Promise<FolderPlan> {
  const start = `${from.lesson}-start`;
  const [base, target] = await Promise.all([snaps.snapshot(from.commit, from.course, start), snaps.snapshot(latest, from.course, start)]);
  const plan: FolderPlan = { course: from.course, from, writes: [], deletes: [], kept: [] };
  const modeOf = (rel: string): '100644' | '100755' => (/(^|\/)gradlew$/.test(rel) ? '100755' : '100644');
  let finals: [Map<string, Buffer>, Map<string, Buffer>] | undefined;
  const solution = async (rel: string) => {
    finals ??= await Promise.all([snaps.snapshot(from.commit, from.course, 'final'), snaps.snapshot(latest, from.course, 'final')]);
    const [a, b] = [finals[0].get(rel), finals[1].get(rel)];
    return a && b && !a.equals(b) ? unifiedDiff(rel, a, b) : undefined;
  };
  for (const rel of [...new Set([...base.keys(), ...target.keys()])].sort()) {
    if (SERVER_OWNED.has(rel)) continue;
    const b = base.get(rel);
    const t = target.get(rel);
    if (b && t && b.equals(t)) continue; // the lessons didn't change it
    const repoPath = `${folder}/${rel}`;
    const oSha = student.get(repoPath)?.sha;
    const bSha = b && blobSha(b);
    const tSha = t && blobSha(t);
    if (oSha === tSha) continue; // already the new version (or both gone)
    if (oSha === bSha) {
      // Untouched by the student: take the new version (or delete it, if the lessons dropped it).
      if (t) plan.writes.push({ path: repoPath, mode: modeOf(rel), content: t });
      else plan.deletes.push(repoPath);
      continue;
    }
    // The student changed it too.
    if (b && t && oSha) {
      const ours = await readOurs(oSha);
      if (isText(ours) && isText(b) && isText(t)) {
        const merged = await mergeText(ours, b, t);
        if (!merged.text.equals(ours)) plan.writes.push({ path: repoPath, mode: modeOf(rel), content: merged.text });
        if (merged.conflicts) {
          plan.kept.push({ path: repoPath, why: `${merged.conflicts} change(s) overlap your own code there, so your lines were kept`, diff: await unifiedDiff(rel, b, t), solution: await solution(rel) });
        }
        continue;
      }
    }
    plan.kept.push({
      path: repoPath,
      why: !t ? 'the lessons removed it, but you changed it, so it was kept' : !oSha ? 'you deleted it, so it stays deleted' : 'you changed it (and it isn’t text), so it was kept',
      diff: b || t ? await unifiedDiff(rel, b, t) : undefined,
    });
  }
  const next = { ...from, commit: latest };
  plan.writes.push({ path: `${folder}/${SOURCE_PATH}`, mode: '100644', content: Buffer.from(sourceText(next)) });
  return plan;
}

const MAX_DIFF_LINES = 60;
const clip = (d: string) => {
  const lines = d.split('\n');
  return lines.length > MAX_DIFF_LINES ? [...lines.slice(0, MAX_DIFF_LINES), `… ${lines.length - MAX_DIFF_LINES} more lines`].join('\n') : d;
};

export function prBody(plans: FolderPlan[], latest: string): string {
  const out = [
    `The training courses changed (training-templates \`${latest.slice(0, 12)}\`). This brings each course you've started up to date. **Your own code isn't overwritten:** files you never changed get the new version, and files you changed are merged line by line.`,
    '',
  ];
  for (const p of plans) {
    const changed = p.writes.filter((w) => !w.path.endsWith(SOURCE_PATH)).length + p.deletes.length;
    out.push(`### ${p.course}`, '', `${changed} file(s) updated from \`${p.from.commit.slice(0, 12)}\`.`, '');
    if (p.kept.length) {
      out.push('Where a change overlaps your own code, your lines were kept. Look at these with a mentor; each shows what changed in the lesson (and in the finished code, when that changed too):', '');
      for (const k of p.kept) {
        out.push(`- \`${k.path}\`: ${k.why}`);
        if (k.diff) out.push('  <details><summary>What changed in the lesson</summary>', '', '  ```diff', ...clip(k.diff).split('\n').map((l) => `  ${l}`), '  ```', '  </details>');
        if (k.solution) out.push('  <details><summary>What changed in the finished code</summary>', '', '  ```diff', ...clip(k.solution).split('\n').map((l) => `  ${l}`), '  ```', '  </details>');
      }
      out.push('');
    }
  }
  out.push('Apply it from the IDE (the **Apply** button in the notification) or merge it here, then build to check that everything still compiles.', '', '_Opened automatically by the FRC 190 training server._');
  return out.join('\n');
}

export function updateBranch(latest: string): string {
  return `${UPDATE_BRANCH_PREFIX}${latest.slice(0, 12)}`;
}

export const isOurPr = (branch: string) => [UPDATE_BRANCH_PREFIX, ...OLD_BRANCH_PREFIXES].some((p) => branch.startsWith(p));

/**
 * Brings one student repo up to `latest`: opens (or keeps) one PR covering every course folder
 * that's behind. `replace`: work it out again even if a PR for `latest` is already open (the
 * student may have edited a file since; the IDE's Apply does this).
 */
export async function updateRepo(
  host: UpdateHost,
  snaps: Snapshots,
  repo: string,
  latest: string,
  o: { dryRun?: boolean; replace?: boolean } = {},
): Promise<RepoResult & { opened?: UpdatePr }> {
  try {
    const branch = updateBranch(latest);
    const open = (await host.listUpdatePrs(repo)).filter((p) => isOurPr(p.branch));
    const same = open.find((p) => p.branch === branch);
    if (same && !o.replace) return { repo, status: 'pending', pr: same.url };
    const tree = await host.readMain(repo);
    const plans: FolderPlan[] = [];
    const skipped: string[] = [];
    for (const p of [...tree.keys()].filter((k) => k.endsWith(`/${SOURCE_PATH}`)).sort()) {
      const folder = p.slice(0, -SOURCE_PATH.length - 1);
      if (folder.includes('/')) continue; // course folders sit at the top
      const from = parseSource((await host.readBlob(repo, tree.get(p)!.sha)).toString('utf8'));
      if (!from || from.commit === latest) continue;
      if (!(await snaps.isPublished(from.commit))) {
        skipped.push(`${folder}: ${from.commit.slice(0, 12)} isn't on training-templates' main`);
        continue;
      }
      try {
        plans.push(await planFolder(snaps, (sha) => host.readBlob(repo, sha), tree, folder, from, latest));
      } catch (err) {
        skipped.push(`${folder}: ${describeError(err)}`);
      }
    }
    const summary = plans.map((p) => ({
      course: p.course,
      from: p.from.commit.slice(0, 12),
      updated: p.writes.filter((w) => !w.path.endsWith(SOURCE_PATH)).length + p.deletes.length,
      kept: p.kept.map((k) => k.path),
    }));
    if (!plans.length) {
      if (!o.dryRun) for (const old of open) await host.closeUpdatePr(repo, old);
      return skipped.length ? { repo, status: 'error', error: skipped.join('; ') } : { repo, status: 'current' };
    }
    if (o.dryRun) return { repo, status: 'would-open', courses: summary };
    for (const old of open) await host.closeUpdatePr(repo, old);
    const pr = await host.openUpdatePr(repo, {
      branch,
      files: plans.flatMap((p) => p.writes),
      deletes: plans.flatMap((p) => p.deletes),
      title: UPDATE_PR_TITLE,
      body: prBody(plans, latest) + (skipped.length ? `\n\nNot updated: ${skipped.join('; ')}` : ''),
    });
    return { repo, status: 'opened', pr: pr.url, opened: pr, courses: summary, ...(skipped.length ? { error: skipped.join('; ') } : {}) };
  } catch (err) {
    return { repo, status: 'error', error: describeError(err) };
  }
}

/** Every student repo, a few at a time (each is several GitHub calls). */
export async function updateAll(
  host: UpdateHost,
  snaps: Snapshots,
  prefix: string,
  latest: string,
  o: { dryRun?: boolean; concurrency?: number; only?: string[] } = {},
): Promise<UpdateRun> {
  const at = new Date().toISOString();
  const repos = o.only ?? (await host.listStudentRepoNames(prefix));
  const results: RepoResult[] = [];
  const limit = o.concurrency ?? 3;
  for (let i = 0; i < repos.length; i += limit) {
    const batch = await Promise.all(repos.slice(i, i + limit).map((r) => updateRepo(host, snaps, r, latest, { dryRun: o.dryRun })));
    results.push(...batch.map(({ opened: _opened, ...r }) => r));
  }
  return { at, commit: latest, results };
}
