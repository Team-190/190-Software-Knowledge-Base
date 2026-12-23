/**
 * Lesson snapshots computed from Team-190/training-templates commits, for update PRs.
 *
 * Every course folder in a student's repo records the training-templates commit and the lesson it
 * was laid down from (`.frc190/source.json`). To bring it up to date, the server needs that lesson's
 * snapshot at the old commit (the student's starting point) and at the new one. Snapshots aren't
 * stored anywhere: they're computed from the commit, the same way CI's `publish` computes the
 * template. Each commit's own tooling (scripts/training.mjs at that commit) does the computing.
 *
 * Only commits on training-templates' main are used: a commit is code this process runs, and
 * main is what mentors reviewed (a student can edit source.json to name any commit).
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { simpleGit, type SimpleGit } from 'simple-git';
import { splitAuth } from './workspace.js';

/** What update PRs need: one course's snapshot at a commit, and whether a commit may be used. */
export interface Snapshots {
  /** `name` is `<lesson>-start` or `final`. Paths are relative to the course folder. */
  snapshot(commit: string, course: string, name: string): Promise<Map<string, Buffer>>;
  /** True if `commit` is on the source repo's main (after fetching it). */
  isPublished(commit: string): Promise<boolean>;
}

type Generator = { courseSnapshot(course: string, name: string): Map<string, string | Buffer> };

const SHA = /^[0-9a-f]{40}$/;

export class TemplateSource implements Snapshots {
  private git?: SimpleGit;
  private readonly checkouts = new Map<string, Promise<string>>();
  private readonly generators = new Map<string, Promise<Generator>>();
  private readonly cache = new Map<string, Map<string, Buffer>>();
  private lastFetch = 0;

  /**
   * `dir`: where the mirror and checkouts live (<STATE_DIR>/training-templates). `url`: an
   * authenticated clone URL of the source repo. `keep`: how many commits stay checked out.
   */
  constructor(private readonly o: { dir: string; url: () => Promise<string>; keep?: number }) {}

  private async repo(): Promise<SimpleGit> {
    if (this.git) return this.git;
    const mirror = path.join(this.o.dir, 'mirror.git');
    if (!existsSync(path.join(mirror, 'HEAD'))) {
      await fs.mkdir(mirror, { recursive: true });
      await simpleGit(mirror).raw(['init', '--quiet', '--bare']);
    }
    this.git = simpleGit(mirror);
    return this.git;
  }

  /** Fetches main (at most every 30 s unless `force`), and `commit` itself if it isn't here yet. */
  private async fetch(commit?: string, force = false): Promise<SimpleGit> {
    const git = await this.repo();
    const have = commit ? await git.raw(['cat-file', '-t', commit]).then((t) => t.trim() === 'commit', () => false) : true;
    if (have && !force && Date.now() - this.lastFetch < 30_000) return git;
    const { url, config } = splitAuth(await this.o.url());
    await git.raw([...config, 'fetch', '--quiet', url, '+refs/heads/main:refs/heads/main']);
    this.lastFetch = Date.now();
    return git;
  }

  async isPublished(commit: string): Promise<boolean> {
    if (!SHA.test(commit)) return false;
    const git = await this.fetch(commit);
    const ancestor = () =>
      git.raw(['merge-base', '--is-ancestor', commit, 'refs/heads/main']).then(
        () => true,
        () => false,
      );
    if (await ancestor()) return true;
    // Maybe main moved since the last fetch.
    await this.fetch(commit, true);
    return ancestor();
  }

  /** The commit's files, checked out once (newest `keep` commits stay). */
  private checkout(commit: string): Promise<string> {
    let p = this.checkouts.get(commit);
    if (!p) {
      p = (async () => {
        const dir = path.join(this.o.dir, 'commits', commit);
        if (existsSync(path.join(dir, 'scripts', 'training.mjs'))) return dir;
        const git = await this.fetch(commit);
        const tmp = `${dir}.tmp-${process.pid}`;
        await fs.rm(tmp, { recursive: true, force: true });
        await fs.mkdir(tmp, { recursive: true });
        // A throwaway index: the mirror is bare and shared.
        const index = path.join(this.o.dir, `index-${commit}`);
        const env = { ...process.env, GIT_INDEX_FILE: index, GIT_WORK_TREE: tmp };
        await git.env(env).raw(['read-tree', commit]);
        await git.env(env).raw(['checkout-index', '--all', '--force']);
        await fs.rm(index, { force: true });
        await fs.rm(dir, { recursive: true, force: true });
        await fs.rename(tmp, dir);
        void this.prune(commit);
        return dir;
      })();
      p.catch(() => this.checkouts.delete(commit));
      this.checkouts.set(commit, p);
    }
    return p;
  }

  private generator(commit: string): Promise<Generator> {
    let g = this.generators.get(commit);
    if (!g) {
      g = this.checkout(commit).then(async (dir) => {
        const mod = (await import(pathToFileURL(path.join(dir, 'scripts', 'training.mjs')).href)) as Partial<Generator>;
        if (typeof mod.courseSnapshot !== 'function') throw new Error(`training-templates@${commit.slice(0, 12)} can't compute snapshots (no courseSnapshot)`);
        return mod as Generator;
      });
      g.catch(() => this.generators.delete(commit));
      this.generators.set(commit, g);
    }
    return g;
  }

  async snapshot(commit: string, course: string, name: string): Promise<Map<string, Buffer>> {
    if (!(await this.isPublished(commit))) throw new Error(`${commit.slice(0, 12)} isn't a commit on training-templates' main`);
    const key = `${commit}/${course}/${name}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const files = (await this.generator(commit)).courseSnapshot(course, name);
    const out = new Map([...files].map(([rel, c]) => [rel, Buffer.isBuffer(c) ? c : Buffer.from(String(c))]));
    // A few hundred snapshots of a few MB at most: keep the newest 64.
    this.cache.set(key, out);
    if (this.cache.size > 64) this.cache.delete(this.cache.keys().next().value!);
    return out;
  }

  /** Removes checked-out commits beyond the newest `keep` (their modules stay loaded until restart). */
  private async prune(just: string): Promise<void> {
    const root = path.join(this.o.dir, 'commits');
    const entries = await fs.readdir(root).catch(() => [] as string[]);
    const dated = await Promise.all(entries.filter((e) => SHA.test(e)).map(async (e) => ({ e, t: (await fs.stat(path.join(root, e))).mtimeMs })));
    const old = dated.sort((a, b) => b.t - a.t).slice(this.o.keep ?? 6).filter((d) => d.e !== just);
    for (const d of old) {
      if (this.generators.has(d.e)) continue; // in use by this process
      await fs.rm(path.join(root, d.e), { recursive: true, force: true });
      this.checkouts.delete(d.e);
    }
  }
}
