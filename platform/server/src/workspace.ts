import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { simpleGit, type SimpleGit } from 'simple-git';
import { HIDDEN_SEGMENTS, resolveInWorkspace, type PathPolicy } from './paths.js';

export type Author = { name: string; email: string };

export type SyncResult =
  | { status: 'ok'; pulled: boolean }
  /** Browser edits conflicted with commits pushed from elsewhere; they were parked on `branch`. */
  | { status: 'conflict'; branch: string };

export type WorkspaceStatus = {
  dirty: boolean;
  lastCommit?: { sha: string; message: string; date: string };
  conflictBranch?: string;
};

export type TreeEntry = { path: string; writable: boolean };

/**
 * Splits an authenticated URL (https://x-access-token:<token>@github.com/...) into the plain URL
 * git may store and `-c` options that send the credentials with this one command only. Students
 * have a terminal in their sandbox, where the working copy's .git/config is readable: the token
 * must never be written there.
 */
export function splitAuth(url: string): { url: string; config: string[] } {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { url, config: [] }; // a local path (dev)
  }
  if (!/^https?:$/.test(u.protocol) || (!u.username && !u.password)) return { url, config: [] };
  const basic = Buffer.from(`${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`).toString('base64');
  u.username = '';
  u.password = '';
  return { url: u.toString(), config: ['-c', `http.extraHeader=Authorization: Basic ${basic}`] };
}

/** Files Eclipse (the Java language server) writes into a project, never the student's work. */
const IDE_METADATA = ['.classpath', '.project', '.factorypath'];

const LOCKED = /index\.lock|Unable to create .*\.lock/;

type Options = {
  /** The git working copy. */
  root: string;
  /**
   * A training course: its folder in the student's one repo (every course is a folder there). The
   * working copy is a sparse checkout of just that folder (plus the repo's root files), every file
   * the IDE sees is relative to it, and commits pick up only it. Unset for a team repo (the whole repo).
   */
  folder?: string;
  /** Returns an authenticated clone/push URL. Called before every network operation (tokens expire). */
  remoteUrl: () => Promise<string>;
  author: Author;
  branch?: string;
  /** What the IDE may read/write (paths.ts). Default `course`. */
  policy?: PathPolicy;
  /** Prefix for side branches that hold conflicting browser edits. Default `web-autosave/`. */
  parkPrefix?: string;
  autosaveMs: number;
  onEvent?: (event: { type: 'committed' | 'pulled' | 'conflict' | 'error'; detail?: string; stats?: CommitStats }) => void;
};

/** Where Check my lesson records passed lessons, inside a course's folder (lesson-tests.ts PROGRESS_PATH). */
const PROGRESS_FILE = '.frc190/progress.json';

/**
 * Clones `url` into `root`; with `folder`, as a sparse checkout of that folder (cone mode keeps the
 * repo's root files too). The token in `config` is used for this command only (never stored).
 */
export async function cloneInto(root: string, url: string, config: string[], branch: string, folder?: string): Promise<void> {
  await fs.mkdir(path.dirname(root), { recursive: true });
  await simpleGit().raw([...config, 'clone', ...(folder ? ['--no-checkout'] : []), '--branch', branch, url, root]);
  if (!folder) return;
  const git = simpleGit(root);
  await git.raw(['sparse-checkout', 'set', '--cone', folder]);
  await git.raw(['checkout', branch]);
}

/**
 * One student's working copy of one project: a course folder in their training repo, or a team
 * repo's branch. All git operations are serialized through a promise chain so a webhook-triggered
 * pull can never interleave with an autosave commit.
 */
export class Workspace {
  private git!: SimpleGit;
  private queue: Promise<unknown> = Promise.resolve();
  private timer?: NodeJS.Timeout;
  private dirty = false;
  private conflictBranch?: string;
  readonly branch: string;
  readonly policy: PathPolicy;

  private readonly absRoot: string;
  private readonly absDir: string;

  constructor(private readonly opts: Options) {
    this.branch = opts.branch ?? 'main';
    this.policy = opts.policy ?? 'course';
    // The path guard compares against absolute paths, and docker -v needs one too.
    this.absRoot = path.resolve(opts.root);
    this.absDir = opts.folder ? path.join(this.absRoot, opts.folder) : this.absRoot;
  }

  /** The git working copy. */
  get root(): string {
    return this.absRoot;
  }

  /** The project the IDE, the sandbox and builds see: the course's folder, or the whole team repo. */
  get dir(): string {
    return this.absDir;
  }

  /** A path relative to the project, as git sees it (relative to the working copy). */
  private inRepo(rel: string): string {
    return this.opts.folder ? path.posix.join(this.opts.folder, rel) : rel;
  }

  /**
   * Runs git work one at a time. The student's VS Code may hold the index lock for a moment (Source
   * Control staging a file): wait and try once more.
   */
  private serialize<T>(fn: () => Promise<T>): Promise<T> {
    const once = () =>
      fn().catch(async (err: unknown) => {
        if (!LOCKED.test(String((err as Error)?.message ?? err))) throw err;
        await new Promise((r) => setTimeout(r, 1500));
        return fn();
      });
    const next = this.queue.then(once, once);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** The remote's plain URL in .git/config, and the credentials for one command. */
  private async auth(): Promise<string[]> {
    const { url, config } = splitAuth(await this.opts.remoteUrl());
    await this.git.remote(['set-url', 'origin', url]);
    return config;
  }

  /** The commit identity the server's autosaves need (the student, as on GitHub). */
  private async setIdentity(): Promise<void> {
    await this.git.addConfig('user.name', this.opts.author.name);
    await this.git.addConfig('user.email', this.opts.author.email);
  }

  /** Clones on first use, otherwise pulls. Safe to call on every IDE open. */
  open(): Promise<SyncResult> {
    return this.serialize(async () => {
      const exists = await fs
        .stat(path.join(this.root, '.git'))
        .then(() => true)
        .catch(() => false);
      if (!exists) {
        const { url, config } = splitAuth(await this.opts.remoteUrl());
        await cloneInto(this.root, url, config, this.branch, this.opts.folder);
        this.git = simpleGit(this.root);
        await this.setIdentity();
        return { status: 'ok', pulled: true } as const;
      }
      this.git = simpleGit(this.root);
      // Every open: the student has a terminal in VS Code and may have changed it.
      await this.setIdentity();
      if (this.opts.folder) await this.git.raw(['sparse-checkout', 'set', '--cone', this.opts.folder]);
      return this.syncLocked();
    });
  }

  async tree(): Promise<TreeEntry[]> {
    const out: TreeEntry[] = [];
    const walk = async (dir: string, rel: string): Promise<void> => {
      for (const e of await fs.readdir(dir, { withFileTypes: true })) {
        const r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) {
          if (HIDDEN_SEGMENTS.has(e.name) || (this.policy === 'course' && e.name === 'gradle')) continue;
          await walk(path.join(dir, e.name), r);
        } else {
          try {
            resolveInWorkspace(this.dir, r, 'read', this.policy);
          } catch {
            continue;
          }
          let writable = true;
          try {
            resolveInWorkspace(this.dir, r, 'write', this.policy);
          } catch {
            writable = false;
          }
          out.push({ path: r, writable });
        }
      }
    };
    await walk(this.dir, '');
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  async readFile(rel: string): Promise<string> {
    return fs.readFile(resolveInWorkspace(this.dir, rel, 'read', this.policy), 'utf8');
  }

  /** Writes a file and (re)starts the autosave timer. */
  async writeFile(rel: string, content: string): Promise<void> {
    const abs = resolveInWorkspace(this.dir, rel, 'write', this.policy);
    await this.serialize(async () => {
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, content);
    });
    this.markDirty();
  }

  /**
   * Writes a file the server owns (outside the student's writable paths, e.g. `.frc190/progress.json`)
   * and (re)starts the autosave timer. Only for fixed, server-chosen paths: never a client's.
   */
  async writeServerFile(rel: typeof PROGRESS_FILE, content: string): Promise<void> {
    const abs = path.join(this.dir, rel);
    await this.serialize(async () => {
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, content);
    });
    this.markDirty();
  }

  /** Reads a server-owned file, or undefined if it doesn't exist yet. */
  async readServerFile(rel: typeof PROGRESS_FILE): Promise<string | undefined> {
    return fs.readFile(path.join(this.dir, rel), 'utf8').catch(() => undefined);
  }

  async deleteFile(rel: string): Promise<void> {
    const abs = resolveInWorkspace(this.dir, rel, 'write', this.policy);
    await this.serialize(() => fs.rm(abs, { force: true }));
    this.markDirty();
  }

  /** What a commit picks up: the course folder's src/ for a course; for a team repo everything the IDE can write. */
  private commitPaths(): string[] {
    // Check my lesson's progress file (server-written) is committed too, once it exists: git refuses a
    // pathspec that matches nothing.
    if (this.policy === 'course') {
      const paths = existsSync(path.join(this.dir, PROGRESS_FILE)) ? ['src', PROGRESS_FILE] : ['src'];
      return paths.map((p) => this.inRepo(p));
    }
    return [
      '.',
      ...[...HIDDEN_SEGMENTS].map((seg) => `:(exclude,glob)**/${seg}/**`),
      // Eclipse metadata the Java language server may write into the project (VS Code's Java extension).
      ...IDE_METADATA.map((name) => `:(exclude,glob)**/${name}`),
      ':(exclude,glob)**/.settings/**',
    ];
  }

  /** `git status` of what a commit picks up, as last seen by checkForEdits (empty: clean). */
  private lastSeen = '';

  /**
   * Notices edits made outside the server's file API (the student's VS Code writes straight to the
   * working copy) and starts the autosave timer. The server calls this every few seconds while the
   * workspace is open. Read-only: it never takes git's index lock.
   */
  async checkForEdits(): Promise<void> {
    if (!this.git) return;
    const now = await this.git.raw(['--no-optional-locks', 'status', '--porcelain', '--untracked-files=all', '--', ...this.commitPaths()]).catch(() => this.lastSeen);
    if (now !== this.lastSeen) {
      this.lastSeen = now;
      if (now.trim()) this.markDirty();
    }
  }

  private markDirty(): void {
    this.dirty = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.commit().catch((err) => this.opts.onEvent?.({ type: 'error', detail: String(err) }));
    }, this.opts.autosaveMs);
  }

  /** Commits any edits (with `message`, or an autosave message) and pushes. */
  commit(message?: string): Promise<SyncResult & { committed: boolean }> {
    clearTimeout(this.timer);
    return this.serialize(async () => {
      await this.git.add(['-A', '--', ...this.commitPaths()]);
      const staged = (await this.git.diff(['--cached', '--name-only'])).trim();
      let committed = false;
      let msg = '';
      let stats: CommitStats | undefined;
      if (staged) {
        const files = staged.split('\n');
        stats = parseNumstat(await this.git.diff(['--cached', '--numstat']).catch(() => ''));
        msg =
          message?.trim() ||
          `Autosave: ${files.length === 1 ? path.posix.basename(files[0]) : `${files.length} files`}`;
        await this.git.commit(msg, undefined, {
          '--author': `${this.opts.author.name} <${this.opts.author.email}>`,
        });
        committed = true;
      }
      this.dirty = false;
      this.lastSeen = '';
      const result = await this.syncLocked();
      if (committed && result.status === 'ok') this.opts.onEvent?.({ type: 'committed', detail: msg, stats });
      return { ...result, committed };
    });
  }

  /** Pulls commits pushed from elsewhere (e.g. the student's laptop). Called by the webhook. */
  sync(): Promise<SyncResult> {
    return this.serialize(() => this.syncLocked());
  }

  private async syncLocked(retried = false): Promise<SyncResult> {
    const auth = await this.auth();
    await this.git.raw([...auth, 'fetch', 'origin', this.branch]);
    const remote = `origin/${this.branch}`;
    const [behind, ahead] = (await this.git.raw(['rev-list', '--left-right', '--count', `${remote}...HEAD`]))
      .trim()
      .split(/\s+/)
      .map(Number);

    // Uncommitted edits in the browser must not block or be lost by a pull: stash around it.
    const hasLocalEdits = !(await this.git.status()).isClean();
    if (behind > 0) {
      if (hasLocalEdits) await this.git.stash(['push', '--include-untracked', '-m', 'ide-sync']);
      try {
        await this.git.rebase([remote]);
      } catch {
        await this.git.rebase(['--abort']).catch(() => undefined);
        const branch = await this.parkConflict(remote);
        if (hasLocalEdits) await this.git.stash(['drop']).catch(() => undefined);
        return { status: 'conflict', branch };
      }
      if (hasLocalEdits) {
        let popFailed = false;
        await this.git.stash(['pop']).catch(() => {
          popFailed = true;
        });
        if (popFailed || (await this.git.status()).conflicted.length > 0) {
          // The pulled commits touched the same lines as unsaved browser edits. git keeps the
          // stash when pop conflicts, so throw away the half-applied result and park the stash.
          await this.git.reset(['--hard', 'HEAD']);
          const branch = await this.parkStash(remote);
          return { status: 'conflict', branch };
        }
      }
      this.opts.onEvent?.({ type: 'pulled' });
    }
    if (ahead > 0 || behind > 0) {
      const aheadNow = Number(
        (await this.git.raw(['rev-list', '--count', `${remote}..HEAD`])).trim(),
      );
      if (aheadNow > 0) {
        try {
          await this.git.raw([...auth, 'push', 'origin', `HEAD:${this.branch}`]);
        } catch (err) {
          // Another course of the same repo (its own working copy) pushed first. Courses are
          // separate folders, so the rebase can't conflict: sync again, once.
          if (!/non-fast-forward|fetch first|rejected/i.test(String((err as Error)?.message ?? err)) || retried) throw err;
          return this.syncLocked(true);
        }
      }
    }
    return { status: 'ok', pulled: behind > 0 };
  }

  /** Saves local commits that conflict with the remote on a side branch, then matches the remote. */
  private async parkConflict(remote: string): Promise<string> {
    const branch = `${this.opts.parkPrefix ?? 'web-autosave/'}${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await this.git.raw([...(await this.auth()), 'push', 'origin', `HEAD:refs/heads/${branch}`]);
    await this.git.reset(['--hard', remote]);
    this.conflictBranch = branch;
    this.opts.onEvent?.({ type: 'conflict', detail: branch });
    return branch;
  }

  /** Same as parkConflict, for uncommitted edits that were stashed. */
  private async parkStash(remote: string): Promise<string> {
    const branch = `${this.opts.parkPrefix ?? 'web-autosave/'}${new Date().toISOString().replace(/[:.]/g, '-')}`;
    // Recreates the edits on a new branch at the commit they were made against, so they apply cleanly.
    await this.git.raw(['stash', 'branch', branch]);
    await this.git.add(['-A', '--', ...this.commitPaths()]);
    await this.git.commit('Unsaved browser edits (conflicted with a push from another computer)', undefined, {
      '--author': `${this.opts.author.name} <${this.opts.author.email}>`,
    });
    await this.git.raw([...(await this.auth()), 'push', 'origin', `HEAD:refs/heads/${branch}`]);
    await this.git.checkout(this.branch);
    await this.git.reset(['--hard', remote]);
    this.conflictBranch = branch;
    this.opts.onEvent?.({ type: 'conflict', detail: branch });
    return branch;
  }

  /** Replaces one file with its content at the start of a lesson (from the template repo's snapshot branch). */
  async resetFile(rel: string, templateUrl: string, snapshotRef: string): Promise<string> {
    const abs = resolveInWorkspace(this.dir, rel, 'write', this.policy);
    const content = await this.serialize(async () => {
      const { url, config } = splitAuth(templateUrl);
      await this.git.raw([...config, 'fetch', url, snapshotRef]);
      const text = await this.git.show([`FETCH_HEAD:${this.inRepo(rel)}`]);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, text);
      return text;
    });
    this.markDirty();
    return content;
  }

  async status(): Promise<WorkspaceStatus> {
    const log = await this.git.log({ maxCount: 1 }).catch(() => undefined);
    const latest = log?.latest;
    return {
      dirty: this.dirty,
      lastCommit: latest ? { sha: latest.hash, message: latest.message, date: latest.date } : undefined,
      conflictBranch: this.conflictBranch,
    };
  }

  clearConflict(): void {
    this.conflictBranch = undefined;
  }

  dispose(): void {
    clearTimeout(this.timer);
  }
}

/** What a commit changed: per file lines added and removed (binary files count 0). */
export type CommitStats = { files: { path: string; added: number; removed: number }[]; added: number; removed: number };

/** Parses `git diff --numstat`. */
export function parseNumstat(text: string): CommitStats {
  const files: CommitStats['files'] = [];
  for (const line of text.split('\n')) {
    const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
    if (m) files.push({ path: m[3], added: m[1] === '-' ? 0 : Number(m[1]), removed: m[2] === '-' ? 0 : Number(m[2]) });
  }
  return { files, added: files.reduce((n, f) => n + f.added, 0), removed: files.reduce((n, f) => n + f.removed, 0) };
}
