import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/** Where an event came from: the server itself, the student's VS Code, the IDE page, or the lesson pane in it. */
export type ActivitySource = 'server' | 'editor' | 'ide' | 'lesson';

/**
 * One thing a student did, or that happened to their work. `t`: ISO time. `lesson`: the lesson the
 * student had open at the time (the lesson pane's page, or the one they checked), when known.
 */
export type ActivityEvent = {
  t: string;
  src: ActivitySource;
  type: string;
  project?: string;
  lesson?: string;
  data?: Record<string, unknown>;
};

/** A file as it was at one moment, from the student's VS Code (about every 10 s while they type). */
export type Snapshot = { t: string; path: string; content: string };

/** Past this an events file starts over, keeping the old one as `.1` (so at most twice this per student). */
export const ACTIVITY_MAX_BYTES = 32 * 1024 * 1024;
/** The same for each student's file snapshots, per project. */
export const SNAPSHOTS_MAX_BYTES = 64 * 1024 * 1024;
/** A larger file isn't snapshotted (nothing a student writes is this big). */
export const SNAPSHOT_MAX_CHARS = 256 * 1024;

const LOGIN = /^[a-z0-9-]{1,39}$/;
const PROJECT = /^[a-z0-9-]{1,80}$/;

type Options = {
  maxBytes?: number;
  snapshotMaxBytes?: number;
  /** Events and snapshots older than this are dropped by [prune]. */
  retentionDays?: number;
  now?: () => Date;
  onError?: (err: unknown) => void;
};

/**
 * Everything each student does in the IDE, for the mentors' page (/mentor): one JSON event per
 * line in `<dir>/events/<login>.jsonl`, and what their files looked like as they typed in
 * `<dir>/snapshots/<login>/<project>.jsonl`. Kept out of every sandbox (each mounts only its own
 * working copy) and served only to mentors. The student's plain-text log (student-log.ts) is
 * separate and unchanged.
 */
export class ActivityStore {
  private readonly queues = new Map<string, Promise<void>>();
  private readonly listeners = new Set<(login: string, e: ActivityEvent) => void>();
  /** Per `<login>/<project>/<path>`: the hash of the last snapshot, so unchanged files aren't stored again. */
  private readonly lastSnapshot = new Map<string, string>();
  /** Parsed events per login, reused while the file hasn't grown. */
  private readonly cache = new Map<string, { size: number; mtime: number; events: ActivityEvent[] }>();
  private readonly maxBytes: number;
  private readonly snapshotMaxBytes: number;
  private readonly retentionDays: number;
  private readonly now: () => Date;
  private readonly onError: (err: unknown) => void;

  constructor(
    readonly dir: string,
    o: Options = {},
  ) {
    this.maxBytes = o.maxBytes ?? ACTIVITY_MAX_BYTES;
    this.snapshotMaxBytes = o.snapshotMaxBytes ?? SNAPSHOTS_MAX_BYTES;
    this.retentionDays = o.retentionDays ?? 180;
    this.now = o.now ?? (() => new Date());
    this.onError = o.onError ?? (() => undefined);
  }

  private eventsFile(login: string): string {
    const name = login.toLowerCase();
    if (!LOGIN.test(name)) throw new Error(`not a GitHub login: ${login}`);
    return path.join(this.dir, 'events', `${name}.jsonl`);
  }

  private snapshotFile(login: string, project: string): string {
    const name = login.toLowerCase();
    if (!LOGIN.test(name)) throw new Error(`not a GitHub login: ${login}`);
    if (!PROJECT.test(project)) throw new Error(`not a project: ${project}`);
    return path.join(this.dir, 'snapshots', name, `${project}.jsonl`);
  }

  /** Runs [fn] after every earlier write to [file]. */
  private enqueue(file: string, fn: () => Promise<void>): Promise<void> {
    const prev = this.queues.get(file) ?? Promise.resolve();
    const next = prev.then(fn).catch((err) => this.onError(err));
    this.queues.set(file, next);
    void next.then(() => {
      if (this.queues.get(file) === next) this.queues.delete(file);
    });
    return next;
  }

  private async append(file: string, text: string, max: number): Promise<void> {
    await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const size = await fs.stat(file).then((s) => s.size, () => 0);
    if (size > 0 && size + Buffer.byteLength(text) > max) await fs.rename(file, `${file}.1`);
    await fs.appendFile(file, text, { mode: 0o600 });
  }

  /** Like [enqueue], for work whose result or failure the caller needs. */
  private async exclusive<T>(file: string, fn: () => Promise<T>): Promise<T> {
    let done: { value: T } | undefined;
    let error: unknown;
    await this.enqueue(file, async () => {
      try {
        done = { value: await fn() };
      } catch (err) {
        error = err;
      }
    });
    if (!done) throw error;
    return done.value;
  }

  /** Deletes everything recorded about [login]. */
  async remove(login: string): Promise<void> {
    const events = this.eventsFile(login);
    await this.flush();
    const name = login.toLowerCase();
    for (const file of [events, ...(await this.snapshotProjects(name)).map((p) => this.snapshotFile(name, p))]) {
      await this.exclusive(file, async () => {
        await fs.rm(file, { force: true });
        await fs.rm(`${file}.1`, { force: true });
      });
    }
    this.cache.delete(events);
    for (const key of this.lastSnapshot.keys()) if (key.startsWith(`${name}/`)) this.lastSnapshot.delete(key);
  }

  /** Everything recorded about [login], as one JSON document in pieces (it can be large). */
  async *exportJson(login: string, extra: Record<string, unknown> = {}): AsyncGenerator<string> {
    yield JSON.stringify({ login: login.toLowerCase(), exportedAt: this.now().toISOString(), ...extra }).slice(0, -1);
    yield `,"events":${JSON.stringify(await this.all(login))},"snapshots":{`;
    for (const [i, project] of (await this.snapshotProjects(login)).entries()) {
      const file = this.snapshotFile(login, project);
      await this.queues.get(file);
      yield `${i ? ',' : ''}${JSON.stringify(project)}:[`;
      for (const [j, s] of (await this.readLines<Snapshot>(file)).entries()) yield (j ? ',' : '') + JSON.stringify(s);
      yield ']';
    }
    yield '}}\n';
  }

  /** Called for every event as it's recorded (the mentors' live view). Returns the unsubscribe. */
  subscribe(fn: (login: string, e: ActivityEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Records an event (`t` defaults to now). Returns at once; [flush] waits for the write. */
  record(login: string, e: Omit<ActivityEvent, 't'> & { t?: string }): void {
    let file: string;
    try {
      file = this.eventsFile(login);
    } catch (err) {
      this.onError(err);
      return;
    }
    const event: ActivityEvent = { t: e.t ?? this.now().toISOString(), src: e.src, type: e.type };
    if (e.project) event.project = e.project;
    if (e.lesson) event.lesson = e.lesson;
    if (e.data && Object.keys(e.data).length) event.data = e.data;
    void this.enqueue(file, () => this.append(file, JSON.stringify(event) + '\n', this.maxBytes));
    for (const fn of this.listeners) {
      try {
        fn(login.toLowerCase(), event);
      } catch (err) {
        this.onError(err);
      }
    }
  }

  /** Stores what a file looks like now, unless it's the same as last time. False if it wasn't stored. */
  snapshot(login: string, project: string, filePath: string, content: string, t?: string): boolean {
    if (content.length > SNAPSHOT_MAX_CHARS || !filePath || filePath.length > 512) return false;
    let file: string;
    try {
      file = this.snapshotFile(login, project);
    } catch (err) {
      this.onError(err);
      return false;
    }
    const key = `${login.toLowerCase()}/${project}/${filePath}`;
    const hash = crypto.createHash('sha1').update(content).digest('base64');
    if (this.lastSnapshot.get(key) === hash) return false;
    this.lastSnapshot.set(key, hash);
    const line = JSON.stringify({ t: t ?? this.now().toISOString(), path: filePath, content } satisfies Snapshot) + '\n';
    void this.enqueue(file, () => this.append(file, line, this.snapshotMaxBytes));
    return true;
  }

  /** Waits for every write so far. */
  async flush(): Promise<void> {
    await Promise.all([...this.queues.values()]);
  }

  private async readLines<T>(file: string): Promise<T[]> {
    const read = (f: string) => fs.readFile(f, 'utf8').then((s) => s.split('\n'), () => [] as string[]);
    const out: T[] = [];
    for (const line of [...(await read(`${file}.1`)), ...(await read(file))]) {
      if (!line) continue;
      try {
        out.push(JSON.parse(line) as T);
      } catch {
        // a line cut short by a crash: skip it
      }
    }
    return out;
  }

  /** Every event [login] has, oldest first (by time). Cached until their file changes. */
  async all(login: string): Promise<ActivityEvent[]> {
    const file = this.eventsFile(login);
    await this.queues.get(file);
    const st = await fs.stat(file).catch(() => undefined);
    const old = await fs.stat(`${file}.1`).catch(() => undefined);
    const size = (st?.size ?? 0) + (old?.size ?? 0);
    const mtime = Math.max(st?.mtimeMs ?? 0, old?.mtimeMs ?? 0);
    const hit = this.cache.get(file);
    if (hit && hit.size === size && hit.mtime === mtime) return hit.events;
    // Batches from the browser and VS Code arrive a few seconds late, after newer server events:
    // keep them in time order (a stable sort, so equal times stay in arrival order).
    const events = (await this.readLines<ActivityEvent>(file)).sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
    this.cache.set(file, { size, mtime, events });
    return events;
  }

  /**
   * One page of [login]'s events, newest first: those before `before` (an ISO time), at most
   * `limit`, only of `types` and `project` when given.
   */
  async page(login: string, o: { before?: string; limit?: number; types?: string[]; sources?: string[]; project?: string } = {}): Promise<ActivityEvent[]> {
    const limit = o.limit ?? 200;
    const types = o.types?.length ? new Set(o.types) : undefined;
    const sources = o.sources?.length ? new Set(o.sources) : undefined;
    const all = await this.all(login);
    const out: ActivityEvent[] = [];
    for (let i = all.length - 1; i >= 0 && out.length < limit; i--) {
      const e = all[i];
      if (o.before && e.t >= o.before) continue;
      if (types && !types.has(e.type)) continue;
      if (sources && !sources.has(e.src)) continue;
      if (o.project && e.project !== o.project) continue;
      out.push(e);
    }
    return out;
  }

  /** Everyone with events, as lowercase logins. */
  async logins(): Promise<string[]> {
    await this.flush();
    const names = await fs.readdir(path.join(this.dir, 'events')).catch(() => [] as string[]);
    return [...new Set(names.map((n) => /^([a-z0-9-]+)\.jsonl(\.1)?$/.exec(n)?.[1]).filter((n): n is string => Boolean(n)))].sort();
  }

  /** The projects [login] has snapshots for. */
  async snapshotProjects(login: string): Promise<string[]> {
    const name = login.toLowerCase();
    if (!LOGIN.test(name)) throw new Error(`not a GitHub login: ${login}`);
    const names = await fs.readdir(path.join(this.dir, 'snapshots', name)).catch(() => [] as string[]);
    return [...new Set(names.map((n) => /^([a-z0-9-]+)\.jsonl(\.1)?$/.exec(n)?.[1]).filter((n): n is string => Boolean(n)))].sort();
  }

  /** The files [login] has snapshots of in [project]: how many, and the first and last time. */
  async snapshotFiles(login: string, project: string): Promise<{ path: string; count: number; first: string; last: string }[]> {
    const file = this.snapshotFile(login, project);
    await this.queues.get(file);
    const by = new Map<string, { path: string; count: number; first: string; last: string }>();
    for (const s of await this.readLines<Snapshot>(file)) {
      const f = by.get(s.path);
      if (f) {
        f.count++;
        f.last = s.t;
      } else by.set(s.path, { path: s.path, count: 1, first: s.t, last: s.t });
    }
    return [...by.values()].sort((a, b) => b.last.localeCompare(a.last));
  }

  /** Every snapshot of one file, oldest first. */
  async snapshotHistory(login: string, project: string, filePath: string): Promise<Snapshot[]> {
    const file = this.snapshotFile(login, project);
    await this.queues.get(file);
    return (await this.readLines<Snapshot>(file)).filter((s) => s.path === filePath);
  }

  /**
   * Drops events and snapshots older than the retention period. A file is rewritten only when its
   * oldest line is past it.
   */
  async prune(): Promise<void> {
    const cutoff = new Date(this.now().getTime() - this.retentionDays * 86_400_000).toISOString();
    const files: string[] = [];
    const eventsDir = path.join(this.dir, 'events');
    for (const n of await fs.readdir(eventsDir).catch(() => [] as string[])) files.push(path.join(eventsDir, n));
    const snapDir = path.join(this.dir, 'snapshots');
    for (const login of await fs.readdir(snapDir).catch(() => [] as string[])) {
      for (const n of await fs.readdir(path.join(snapDir, login)).catch(() => [] as string[])) files.push(path.join(snapDir, login, n));
    }
    for (const f of files) {
      if (!/\.jsonl(\.1)?$/.test(f)) continue;
      const base = f.replace(/\.1$/, '');
      await this.enqueue(base, async () => {
        const text = await fs.readFile(f, 'utf8').catch(() => '');
        const first = /"t":"([^"]+)"/.exec(text.slice(0, 200))?.[1];
        if (!first || first >= cutoff) return;
        const kept = text.split('\n').filter((line) => {
          const t = /"t":"([^"]+)"/.exec(line.slice(0, 200))?.[1];
          return t !== undefined && t >= cutoff;
        });
        if (kept.length) await fs.writeFile(f, kept.join('\n') + '\n', { mode: 0o600 });
        else await fs.rm(f, { force: true });
      });
    }
    this.cache.clear();
  }
}
