/**
 * Lesson-update PRs. A student repo is generated from its course's template once, so a lesson fix
 * (a reworded TODO, a moved method, a new lesson test) only reaches repos made after it. When CI
 * republishes a template's `main`, this opens a PR on each student repo that brings over the new
 * version of every file **the student hasn't changed**; files they changed are left alone and
 * listed in the PR, so a mentor can help them reset one by hand ("Reset file to lesson start").
 *
 * "Unchanged" means the file on the student's main is still the version they started from: the
 * repo's first commit (GitHub's "generate from template" copy), or, once a lesson update has been
 * merged, the template version recorded in `.frc190/lessons.json` by that update. Toolchain files
 * are not touched here: toolchain-update PRs (toolchain-updates.ts) own them.
 */

import { describeError, type ToolchainFile, type ToolchainHost, type UpdatePr, type RepoResult, type CourseRun } from './toolchain-updates.js';

export const LESSON_STAMP_PATH = '.frc190/lessons.json';
export const LESSON_BRANCH_PREFIX = 'lesson-update/';
export const LESSON_PR_TITLE = 'Update lesson files';

/** path -> git blob SHA. Equal SHAs mean equal content. */
export type Tree = Map<string, { sha: string; mode: string }>;
/** What a lesson update brought in: the template commit and every lesson file's blob SHA. */
export type LessonStamp = { template: string; files: Record<string, string> };

/** What lesson updates need from GitHub, on top of the PR calls toolchain updates use. */
export interface LessonHost extends Pick<ToolchainHost, 'listStudentRepoNames' | 'listUpdatePrs' | 'closeUpdatePr' | 'openUpdatePr' | 'mergeUpdatePr'> {
  /** The template's main (its commit and files) and the paths on its `toolchain` branch; undefined if unpublished. */
  readTemplate(template: string): Promise<{ commit: string; files: Tree; toolchainPaths: Set<string> } | undefined>;
  /** The files on the repo's main. */
  readMain(repo: string): Promise<Tree>;
  /** The files of the repo's first commit (what it was generated with). */
  readRootTree(repo: string): Promise<Tree>;
  /** `.frc190/lessons.json` on the repo's main, if a lesson update was ever merged. */
  readLessonStamp(repo: string): Promise<LessonStamp | undefined>;
  /** A blob's bytes from the template repo. */
  readBlob(template: string, sha: string): Promise<Buffer>;
}

export type LessonPlan = {
  /** Files to write (new template version) and to delete (gone from the template). */
  writes: string[];
  deletes: string[];
  /** Files the template changed that the student changed too: left alone. */
  skipped: string[];
  stamp: LessonStamp;
};

export function parseLessonStamp(text: string | undefined): LessonStamp | undefined {
  if (!text) return undefined;
  try {
    const s = JSON.parse(text) as LessonStamp;
    return typeof s.template === 'string' && s.files && typeof s.files === 'object' ? s : undefined;
  } catch {
    return undefined;
  }
}

export function lessonBranch(templateCommit: string): string {
  return `${LESSON_BRANCH_PREFIX}${templateCommit.slice(0, 8)}`;
}

/** Template files a lesson update manages: everything but the toolchain's and the platform's own. */
export function isLessonPath(p: string, toolchainPaths: Set<string>): boolean {
  return !p.startsWith('.frc190/') && !toolchainPaths.has(p);
}

/**
 * Per file: already the new version → nothing; still the starting version → take the template's
 * (or delete it, if the template dropped it); otherwise the student changed it → skip it, and
 * report it only if the template changed it too.
 */
export function planLessonUpdate(
  student: Tree,
  baseline: Map<string, string>,
  template: { commit: string; files: Tree; toolchainPaths: Set<string> },
): LessonPlan {
  const writes: string[] = [];
  const deletes: string[] = [];
  const skipped: string[] = [];
  const files: Record<string, string> = {};
  const paths = new Set([...baseline.keys(), ...template.files.keys()].filter((p) => isLessonPath(p, template.toolchainPaths)));
  for (const p of [...paths].sort()) {
    const cur = student.get(p)?.sha;
    const base = baseline.get(p);
    const next = template.files.get(p)?.sha;
    if (next) files[p] = next;
    if (cur === next) continue;
    if (cur === base) (next ? writes : deletes).push(p);
    else if (next !== base) skipped.push(p);
  }
  return { writes, deletes, skipped, stamp: { template: template.commit, files } };
}

export function lessonPrBody(plan: LessonPlan): string {
  const list = (ps: string[], suffix = '') => ps.map((p) => `- \`${p}\`${suffix}`);
  return [
    'The lessons changed since your project was made. This PR brings over the new version of every lesson file **you have not changed**, so none of your work is touched:',
    '',
    ...list(plan.writes),
    ...list(plan.deletes, ' (removed)'),
    '',
    ...(plan.skipped.length
      ? [
          'These files changed in the lessons too, but you have edited them, so they were **left as they are**. If one stops matching its lesson, ask a mentor (the IDE can reset a file to the start of a lesson):',
          '',
          ...list(plan.skipped),
          '',
        ]
      : []),
    'Apply it from the IDE (the **Apply** button in the notification) or merge it here, then build to check that everything still compiles.',
    '',
    '_Opened automatically by the FRC 190 training server._',
  ].join('\n');
}

/** Where the student started: the last merged lesson update, else the repo's first commit. */
async function baselineOf(host: LessonHost, repo: string): Promise<Map<string, string>> {
  const stamp = await host.readLessonStamp(repo);
  if (stamp) return new Map(Object.entries(stamp.files));
  return new Map([...(await host.readRootTree(repo))].map(([p, e]) => [p, e.sha]));
}

export type LessonRepoResult = RepoResult & { writes?: number; deletes?: number; skipped?: string[] };

/** Brings one student repo's untouched lesson files up to date (opens a PR if any changed). */
export async function updateLessonRepo(
  host: LessonHost,
  course: { templateRepo: string },
  repo: string,
  template: { commit: string; files: Tree; toolchainPaths: Set<string> },
  o: { dryRun?: boolean; replace?: boolean } = {},
): Promise<LessonRepoResult & { opened?: UpdatePr }> {
  try {
    const branch = lessonBranch(template.commit);
    const open = (await host.listUpdatePrs(repo)).filter((p) => p.branch.startsWith(LESSON_BRANCH_PREFIX));
    const same = open.find((p) => p.branch === branch);
    if (same && !o.replace) return { repo, status: 'pending', pr: same.url };
    const plan = planLessonUpdate(await host.readMain(repo), await baselineOf(host, repo), template);
    const counts = { writes: plan.writes.length, deletes: plan.deletes.length, skipped: plan.skipped };
    if (!plan.writes.length && !plan.deletes.length) {
      if (!o.dryRun) for (const old of open) await host.closeUpdatePr(repo, old);
      return { repo, status: 'current', ...counts };
    }
    if (o.dryRun) return { repo, status: 'would-open', ...counts };
    for (const old of open) await host.closeUpdatePr(repo, old);
    const files: ToolchainFile[] = [];
    for (const p of plan.writes) {
      const e = template.files.get(p)!;
      files.push({ path: p, mode: e.mode === '100755' ? '100755' : '100644', content: await host.readBlob(course.templateRepo, e.sha) });
    }
    files.push({ path: LESSON_STAMP_PATH, mode: '100644', content: Buffer.from(JSON.stringify(plan.stamp, null, 2) + '\n') });
    const pr = await host.openUpdatePr(repo, { branch, files, deletes: plan.deletes, title: LESSON_PR_TITLE, body: lessonPrBody(plan) });
    return { repo, status: 'opened', pr: pr.url, opened: pr, ...counts };
  } catch (err) {
    return { repo, status: 'error', error: describeError(err) };
  }
}

export async function updateLessonCourse(
  host: LessonHost,
  course: { id: string; templateRepo: string; studentRepoPrefix: string },
  o: { dryRun?: boolean; concurrency?: number } = {},
): Promise<CourseRun> {
  const at = new Date().toISOString();
  const template = await host.readTemplate(course.templateRepo);
  if (!template) return { course: course.id, at, note: `${course.templateRepo} has no main branch yet (publish the course first)`, results: [] };
  const repos = await host.listStudentRepoNames(course.studentRepoPrefix);
  const results: LessonRepoResult[] = [];
  // A few at a time, like toolchain updates: each repo is several GitHub calls.
  const limit = o.concurrency ?? 3;
  for (let i = 0; i < repos.length; i += limit) {
    const batch = await Promise.all(repos.slice(i, i + limit).map((r) => updateLessonRepo(host, course, r, template, { dryRun: o.dryRun })));
    results.push(...batch.map(({ opened: _opened, ...r }) => r));
  }
  return { course: course.id, at, results };
}
