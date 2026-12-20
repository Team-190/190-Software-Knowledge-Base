/**
 * Toolchain-update PRs. Student repos are generated from a course's template once, so a WPILib,
 * vendordep or GompeiLib bump only reaches new repos by itself. `npm run training -- publish` also
 * pushes a `toolchain` branch to each template repo: just the toolchain files (build.gradle,
 * settings.gradle, the Gradle wrapper, vendordeps/, .wpilib/) plus `.frc190/toolchain.json`, a stamp
 * with a fingerprint of those files. When a student repo's stamp differs, this opens a PR on it that
 * changes only those files. Students apply it from the IDE (or a mentor merges it on GitHub).
 */

export const STAMP_PATH = '.frc190/toolchain.json';
export const TOOLCHAIN_BRANCH = 'toolchain';
export const UPDATE_BRANCH_PREFIX = 'toolchain-update/';

export type Stamp = {
  fingerprint: string;
  wpilib?: string;
  java?: number;
  gradle?: string;
  gompeilib?: string | null;
  vendordeps?: Record<string, string | null>;
};

export type ToolchainFile = { path: string; mode: '100644' | '100755'; content: Buffer };
export type UpdatePr = { number: number; branch: string; url: string; title: string };

/** What toolchain updates need from GitHub; github.ts implements it with the App's token. */
export interface ToolchainHost {
  /** The template's `toolchain` branch, or undefined if it hasn't been published yet. */
  readToolchainBranch(template: string): Promise<{ stamp: Stamp; files: ToolchainFile[] } | undefined>;
  /** Names (without org) of the org's student training repos starting with prefix. */
  listStudentRepoNames(prefix: string): Promise<string[]>;
  /** The stamp on the repo's main branch; undefined for repos made before stamps existed. */
  readStamp(repo: string): Promise<Stamp | undefined>;
  /** Paths on the repo's main branch under the given prefix. */
  listPaths(repo: string, prefix: string): Promise<string[]>;
  /** Open update PRs the server made: toolchain ones and lesson ones (lesson-updates.ts). */
  listUpdatePrs(repo: string): Promise<UpdatePr[]>;
  closeUpdatePr(repo: string, pr: UpdatePr): Promise<void>;
  /** Commits files (and deletions) on top of main to `branch` and opens a PR into main. */
  openUpdatePr(repo: string, o: { branch: string; files: ToolchainFile[]; deletes: string[]; title: string; body: string }): Promise<UpdatePr>;
  mergeUpdatePr(repo: string, pr: UpdatePr): Promise<void>;
}

export type RepoResult = {
  repo: string;
  status: 'current' | 'opened' | 'pending' | 'error' | 'would-open';
  pr?: string;
  error?: string;
};

export type CourseRun = { course: string; at: string; note?: string; results: RepoResult[] };

export function parseStamp(text: string | undefined): Stamp | undefined {
  if (!text) return undefined;
  try {
    const s = JSON.parse(text) as Stamp;
    return typeof s.fingerprint === 'string' ? s : undefined;
  } catch {
    return undefined;
  }
}

export function updateBranch(stamp: Stamp): string {
  return `${UPDATE_BRANCH_PREFIX}${stamp.fingerprint.slice(0, 8)}`;
}

/** "WPILib 2027.0.0-alpha-7 → 2027.0.0-alpha-8", or a generic title when WPILib didn't change. */
export function prTitle(from: Stamp | undefined, to: Stamp): string {
  if (from?.wpilib && to.wpilib && from.wpilib !== to.wpilib) return `Update toolchain: WPILib ${from.wpilib} → ${to.wpilib}`;
  return `Update toolchain${to.wpilib ? ` (WPILib ${to.wpilib})` : ''}`;
}

/** Old → new versions, one row per thing that changed (or every row, for an unstamped repo). */
export function versionRows(from: Stamp | undefined, to: Stamp): [string, string, string][] {
  const rows: [string, string, string][] = [];
  const add = (name: string, a: unknown, b: unknown) => {
    const x = a == null ? '—' : String(a);
    const y = b == null ? '—' : String(b);
    if (x !== y || !from) rows.push([name, x, y]);
  };
  add('WPILib', from?.wpilib, to.wpilib);
  add('Java', from?.java, to.java);
  add('Gradle', from?.gradle, to.gradle);
  add('GompeiLib', from?.gompeilib, to.gompeilib);
  const deps = new Set([...Object.keys(from?.vendordeps ?? {}), ...Object.keys(to.vendordeps ?? {})]);
  for (const d of [...deps].sort()) add(d, from?.vendordeps?.[d], to.vendordeps?.[d]);
  return rows;
}

export function prBody(from: Stamp | undefined, to: Stamp, files: ToolchainFile[], deletes: string[]): string {
  const rows = versionRows(from, to);
  return [
    'The course moved to a newer toolchain. This PR updates **only** the build files, so your code is not touched:',
    '',
    ...[...files.map((f) => f.path), ...deletes.map((d) => `${d} (removed)`)].sort().map((p) => `- \`${p}\``),
    '',
    rows.length ? '| | Before | After |\n| --- | --- | --- |\n' + rows.map((r) => `| ${r.join(' | ')} |`).join('\n') : 'Only build-file details changed.',
    '',
    'Apply it from the IDE (the **Apply** button in the notification) or merge it here.',
    'If your code stops compiling afterwards, ask a mentor.',
    '',
    '_Opened automatically by the FRC 190 training server._',
  ].join('\n');
}

/** Runs fn over items, at most `limit` at a time, keeping order. */
async function pool<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export function describeError(err: unknown): string {
  const status = (err as { status?: number }).status;
  if (status === 403) {
    return "GitHub refused (403): accept the training App's new \"Pull requests: read and write\" permission (org settings → GitHub Apps → Review request).";
  }
  return (err as Error).message ?? String(err);
}

/** Brings one student repo up to date with the template's toolchain (opens a PR if needed). */
export async function updateRepo(
  host: ToolchainHost,
  repo: string,
  target: { stamp: Stamp; files: ToolchainFile[] },
  dryRun = false,
): Promise<RepoResult> {
  try {
    const current = await host.readStamp(repo);
    if (current?.fingerprint === target.stamp.fingerprint) return { repo, status: 'current' };
    const branch = updateBranch(target.stamp);
    const open = (await host.listUpdatePrs(repo)).filter((p) => p.branch.startsWith(UPDATE_BRANCH_PREFIX));
    const same = open.find((p) => p.branch === branch);
    if (same) return { repo, status: 'pending', pr: same.url };
    if (dryRun) return { repo, status: 'would-open' };
    for (const old of open) await host.closeUpdatePr(repo, old);
    const wanted = new Set(target.files.map((f) => f.path));
    const deletes = (await host.listPaths(repo, 'vendordeps/')).filter((p) => p.endsWith('.json') && !wanted.has(p));
    const pr = await host.openUpdatePr(repo, {
      branch,
      files: target.files,
      deletes,
      title: prTitle(current, target.stamp),
      body: prBody(current, target.stamp, target.files, deletes),
    });
    return { repo, status: 'opened', pr: pr.url };
  } catch (err) {
    return { repo, status: 'error', error: describeError(err) };
  }
}

export async function updateCourse(
  host: ToolchainHost,
  course: { id: string; templateRepo: string; studentRepoPrefix: string },
  o: { dryRun?: boolean; concurrency?: number } = {},
): Promise<CourseRun> {
  const at = new Date().toISOString();
  const target = await host.readToolchainBranch(course.templateRepo);
  if (!target) {
    return { course: course.id, at, note: `${course.templateRepo} has no ${TOOLCHAIN_BRANCH} branch yet (publish the course first)`, results: [] };
  }
  const repos = await host.listStudentRepoNames(course.studentRepoPrefix);
  const results = await pool(repos, o.concurrency ?? 3, (r) => updateRepo(host, r, target, o.dryRun));
  return { course: course.id, at, results };
}
