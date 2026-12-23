/**
 * After a server update, every student environment starts over from GitHub, so nothing left over
 * from the old version (a working copy laid out the old way, the old Java language server's caches,
 * a sandbox on the old image) can get in the way.
 *
 * On start, the server compares what it is now (its version and the runner image) with what it was
 * last time (<WORKSPACES_DIR>/.last-version). When they differ, it:
 *   - saves what isn't on GitHub yet: uncommitted edits and unpushed commits in a working copy are
 *     pushed to `rescue/<time>` in the same repo. A working copy whose rescue push fails (offline at an
 *     event) is kept as it is and reported, never deleted;
 *   - removes every working copy and every project's VS Code data (settings, Java caches). Logs,
 *     activity and the server's own state stay. (Sandboxes are removed on every start already:
 *     Runner.cleanupOrphans.)
 *   - records the new version, then clones again in the background, a few at a time, every project
 *     a student had, the way it's laid out now. Opening a project before that finishes clones it then.
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { simpleGit } from 'simple-git';
import { cloneInto, splitAuth } from './workspace.js';

export const VERSION_FILE = '.last-version';
export const REPORT_FILE = '.environment-reset.json';

/** Where a student's project lives now: its repo (owner/name), branch and course folder. */
export type ProjectHome = { repo: string; branch: string; folder?: string };

export type ResetReport = {
  at: string;
  from?: string;
  to: string;
  removed: string[];
  rescued: { project: string; branch: string }[];
  /** Working copies kept because their unsaved work couldn't be pushed. */
  kept: { project: string; error: string }[];
  recloned: string[];
  recloneErrors: { project: string; error: string }[];
};

type Options = {
  workspacesDir: string;
  /** What this server is now. Equal to last time: nothing is reset. */
  version: string;
  /** An authenticated URL for owner/name (tokens expire: asked for each push and clone). */
  authedUrl: (repo: string) => Promise<string>;
  /** Where a login's project lives now, or undefined if the project no longer exists. */
  home: (login: string, project: string) => ProjectHome | undefined;
  log: (msg: string, data?: object) => void;
  concurrency?: number;
};

/** owner/name from a remote URL (https://github.com/owner/name(.git)); undefined for a local path (dev). */
function repoOfUrl(url: string): string | undefined {
  const m = /github\.com[/:]([^/]+)\/([^/]+?)(\.git)?\/?$/.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : undefined;
}

/** Pushes a working copy's unsaved work to rescue/<time>; returns the branch, or undefined if nothing was unsaved. */
async function rescue(dir: string, authedUrl: Options['authedUrl']): Promise<string | undefined> {
  const git = simpleGit(dir);
  const branch = (await git.raw(['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
  const status = await git.status();
  if (!status.isClean()) {
    await git.raw(['add', '-A']);
    await git.raw(['-c', 'user.name=FRC 190 Training', '-c', 'user.email=training@frc190code.com', 'commit', '--quiet', '-m', 'Unsaved work, saved before a training server update']);
  }
  const upstream = `origin/${branch}`;
  const ahead = await git
    .raw(['rev-list', '--count', `${upstream}..HEAD`])
    .then((n) => Number(n.trim()))
    .catch(() => Number.NaN); // no upstream: everything is unsaved
  if (ahead === 0) return undefined;
  const origin = (await git.raw(['remote', 'get-url', 'origin'])).trim();
  const repo = repoOfUrl(origin);
  const { url, config } = repo ? splitAuth(await authedUrl(repo)) : { url: origin, config: [] as string[] };
  const target = `rescue/${new Date().toISOString().replace(/[:.]/g, '-')}`;
  await git.raw([...config, 'push', '--quiet', url, `HEAD:refs/heads/${target}`]);
  return target;
}

async function dirs(p: string): Promise<string[]> {
  return (await fs.readdir(p, { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name);
}

/**
 * Resets every student environment if the server changed since last start. Returns the report, or
 * undefined if nothing changed. Cloning again goes on in the background (`recloned` fills in as it
 * does; the report file is rewritten at the end).
 */
export async function resetEnvironmentsIfUpdated(o: Options): Promise<ResetReport | undefined> {
  const versionFile = path.join(o.workspacesDir, VERSION_FILE);
  const before = (await fs.readFile(versionFile, 'utf8').catch(() => '')).trim() || undefined;
  if (before === o.version) return undefined;
  await fs.mkdir(o.workspacesDir, { recursive: true });
  const report: ResetReport = { at: new Date().toISOString(), from: before, to: o.version, removed: [], rescued: [], kept: [], recloned: [], recloneErrors: [] };
  const again: { login: string; project: string; home: ProjectHome }[] = [];
  for (const login of await dirs(o.workspacesDir)) {
    const loginDir = path.join(o.workspacesDir, login);
    for (const project of await dirs(loginDir)) {
      const dir = path.join(loginDir, project);
      const id = `${login}/${project}`;
      if (existsSync(path.join(dir, '.git'))) {
        try {
          const branch = await rescue(dir, o.authedUrl);
          if (branch) report.rescued.push({ project: id, branch });
        } catch (err) {
          report.kept.push({ project: id, error: String((err as Error)?.message ?? err).slice(0, 500) });
          o.log(`kept ${id}: its unsaved work couldn't be pushed`, { err: String(err) });
          continue;
        }
      }
      await fs.rm(dir, { recursive: true, force: true });
      report.removed.push(id);
      const home = o.home(login, project);
      if (home) again.push({ login, project, home });
    }
    // VS Code settings and Java caches of every project (runner.ts hostVscodeData).
    await fs.rm(path.join(loginDir, '.vscode-data'), { recursive: true, force: true });
  }
  await fs.writeFile(versionFile, `${o.version}\n`);
  // One write at a time, each whole (a reader never sees half a file).
  let writing: Promise<unknown> = Promise.resolve();
  const writeReport = () => {
    const file = path.join(o.workspacesDir, REPORT_FILE);
    const text = JSON.stringify(report, null, 2) + '\n';
    writing = writing.then(() => fs.writeFile(`${file}.tmp`, text).then(() => fs.rename(`${file}.tmp`, file))).catch(() => undefined);
    return writing;
  };
  await writeReport();
  o.log(`server updated (${before ?? 'first start'} -> ${o.version}): reset ${report.removed.length} working copies`, {
    rescued: report.rescued.length,
    kept: report.kept.length,
  });

  // Clone again in the background; an open in the meantime clones by itself (Workspace.open).
  void (async () => {
    const limit = o.concurrency ?? 4;
    for (let i = 0; i < again.length; i += limit) {
      await Promise.all(
        again.slice(i, i + limit).map(async ({ login, project, home }) => {
          const root = path.join(o.workspacesDir, login, project);
          if (existsSync(root)) return; // opened meanwhile
          const tmp = path.join(o.workspacesDir, login, `.reclone-${project}`);
          try {
            await fs.rm(tmp, { recursive: true, force: true });
            const { url, config } = splitAuth(await o.authedUrl(home.repo));
            await cloneInto(tmp, url, config, home.branch, home.folder);
            if (existsSync(root)) await fs.rm(tmp, { recursive: true, force: true });
            else await fs.rename(tmp, root);
            report.recloned.push(`${login}/${project}`);
          } catch (err) {
            await fs.rm(tmp, { recursive: true, force: true }).catch(() => undefined);
            report.recloneErrors.push({ project: `${login}/${project}`, error: String((err as Error)?.message ?? err).slice(0, 500) });
          }
        }),
      );
    }
    await writeReport();
    o.log(`cloned ${report.recloned.length} of ${again.length} projects again after the update`, { errors: report.recloneErrors.length });
  })();
  return report;
}

/** The last reset's report, for mentors. */
export async function readResetReport(workspacesDir: string): Promise<ResetReport | undefined> {
  try {
    return JSON.parse(await fs.readFile(path.join(workspacesDir, REPORT_FILE), 'utf8')) as ResetReport;
  } catch {
    return undefined;
  }
}
