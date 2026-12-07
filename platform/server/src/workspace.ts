import fs from 'node:fs/promises';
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

type Options = {
  root: string;
  /** Returns an authenticated clone/push URL. Called before every network operation (tokens expire). */
  remoteUrl: () => Promise<string>;
  author: Author;
  branch?: string;
  /** What the IDE may read/write (paths.ts). Default `course`. */
  policy?: PathPolicy;
  /** Prefix for side branches that hold conflicting browser edits. Default `web-autosave/`. */
  parkPrefix?: string;
  autosaveMs: number;
  onEvent?: (event: { type: 'committed' | 'pulled' | 'conflict' | 'error'; detail?: string }) => void;
};

/**
 * One student's working copy of one course repo. All git operations are serialized through a
 * promise chain so a webhook-triggered pull can never interleave with an autosave commit.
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

  constructor(private readonly opts: Options) {
    this.branch = opts.branch ?? 'main';
    this.policy = opts.policy ?? 'course';
    // The path guard compares against absolute paths, and docker -v needs one too.
    this.absRoot = path.resolve(opts.root);
  }

  get root(): string {
    return this.absRoot;
  }

  private serialize<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async setRemote(): Promise<void> {
    await this.git.remote(['set-url', 'origin', await this.opts.remoteUrl()]);
  }

  /** Clones on first use, otherwise pulls. Safe to call on every IDE open. */
  open(): Promise<SyncResult> {
    return this.serialize(async () => {
      const exists = await fs
        .stat(path.join(this.root, '.git'))
        .then(() => true)
        .catch(() => false);
      if (!exists) {
        await fs.mkdir(path.dirname(this.root), { recursive: true });
        await simpleGit().clone(await this.opts.remoteUrl(), this.root, ['--branch', this.branch]);
        this.git = simpleGit(this.root);
        await this.git.addConfig('user.name', this.opts.author.name);
        await this.git.addConfig('user.email', this.opts.author.email);
        return { status: 'ok', pulled: true } as const;
      }
      this.git = simpleGit(this.root);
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
            resolveInWorkspace(this.root, r, 'read', this.policy);
          } catch {
            continue;
          }
          let writable = true;
          try {
            resolveInWorkspace(this.root, r, 'write', this.policy);
          } catch {
            writable = false;
          }
          out.push({ path: r, writable });
        }
      }
    };
    await walk(this.root, '');
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  async readFile(rel: string): Promise<string> {
    return fs.readFile(resolveInWorkspace(this.root, rel, 'read', this.policy), 'utf8');
  }

  /** Writes a file and (re)starts the autosave timer. */
  async writeFile(rel: string, content: string): Promise<void> {
    const abs = resolveInWorkspace(this.root, rel, 'write', this.policy);
    await this.serialize(async () => {
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, content);
    });
    this.markDirty();
  }

  async deleteFile(rel: string): Promise<void> {
    const abs = resolveInWorkspace(this.root, rel, 'write', this.policy);
    await this.serialize(() => fs.rm(abs, { force: true }));
    this.markDirty();
  }

  /** What a commit picks up: src/ for a course; for a team repo everything the IDE can write. */
  private commitPaths(): string[] {
    if (this.policy === 'course') return ['src'];
    return ['.', ...[...HIDDEN_SEGMENTS].map((seg) => `:(exclude,glob)**/${seg}/**`)];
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
      if (staged) {
        const files = staged.split('\n');
        const msg =
          message?.trim() ||
          `Autosave: ${files.length === 1 ? path.posix.basename(files[0]) : `${files.length} files`}`;
        await this.git.commit(msg, undefined, {
          '--author': `${this.opts.author.name} <${this.opts.author.email}>`,
        });
        committed = true;
      }
      this.dirty = false;
      const result = await this.syncLocked();
      if (committed && result.status === 'ok') this.opts.onEvent?.({ type: 'committed' });
      return { ...result, committed };
    });
  }

  /** Pulls commits pushed from elsewhere (e.g. the student's laptop). Called by the webhook. */
  sync(): Promise<SyncResult> {
    return this.serialize(() => this.syncLocked());
  }

  private async syncLocked(): Promise<SyncResult> {
    await this.setRemote();
    await this.git.fetch('origin', this.branch);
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
      if (aheadNow > 0) await this.git.push('origin', `HEAD:${this.branch}`);
    }
    return { status: 'ok', pulled: behind > 0 };
  }

  /** Saves local commits that conflict with the remote on a side branch, then matches the remote. */
  private async parkConflict(remote: string): Promise<string> {
    const branch = `${this.opts.parkPrefix ?? 'web-autosave/'}${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await this.git.push('origin', `HEAD:refs/heads/${branch}`);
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
    await this.git.push('origin', `HEAD:refs/heads/${branch}`);
    await this.git.checkout(this.branch);
    await this.git.reset(['--hard', remote]);
    this.conflictBranch = branch;
    this.opts.onEvent?.({ type: 'conflict', detail: branch });
    return branch;
  }

  /** Replaces one file with its content at the start of a lesson (from the template repo). */
  async resetFile(rel: string, templateUrl: string, snapshotRef: string): Promise<string> {
    const abs = resolveInWorkspace(this.root, rel, 'write', this.policy);
    const content = await this.serialize(async () => {
      await this.git.fetch(templateUrl, snapshotRef);
      const text = await this.git.show([`FETCH_HEAD:${rel}`]);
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
