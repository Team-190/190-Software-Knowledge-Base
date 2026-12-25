import fs from 'node:fs/promises';
import path from 'node:path';

/** A log file starts over (the old one kept as <login>.log.1) when it passes this. */
export const STUDENT_LOG_MAX_BYTES = 1_000_000;

export type StudentLogInfo = {
  login: string;
  /** When the log was last written (Unix ms). */
  lastWrite: number;
  bytes: number;
};

/**
 * One log per student: what they did on the server, one entry per line, for mentors helping them
 * (the FRC 190 Training Server app's People page). Sign-ins and going offline (presence.ts), the
 * projects they open, saves, builds and their errors, lesson checks, simulations and their crashes,
 * and their sandbox starting and stopping.
 *
 * `<dir>/<login>.log`, plain text, an entry per line: `<ISO time> [<project>] <text>`, then any
 * detail lines indented by two spaces. Kept out of every sandbox (each mounts only its own
 * working copy) and readable only after the app's admin unlock. Each file is capped at
 * STUDENT_LOG_MAX_BYTES, plus one older file.
 */
export class StudentLogs {
  /** Per login: the write in progress, so entries keep their order. */
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    readonly dir: string,
    private readonly maxBytes = STUDENT_LOG_MAX_BYTES,
    private readonly now: () => Date = () => new Date(),
    private readonly onError: (err: unknown) => void = () => undefined,
  ) {}

  private file(login: string): string {
    const name = login.toLowerCase();
    if (!/^[a-z0-9-]{1,39}$/.test(name)) throw new Error(`not a GitHub login: ${login}`);
    return path.join(this.dir, `${name}.log`);
  }

  /**
   * Adds an entry to [login]'s log. Returns at once (errors go to onError); [flush] waits for it.
   * `details`: extra lines under it (build errors, the end of a crashed simulation's output).
   */
  write(login: string, project: string | undefined, text: string, details: string[] = []): void {
    let file: string;
    try {
      file = this.file(login);
    } catch (err) {
      this.onError(err);
      return;
    }
    const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ').trimEnd();
    const entry =
      `${this.now().toISOString()} ${project ? `[${project}] ` : ''}${oneLine(text)}\n` +
      details.map((d) => `  ${oneLine(d)}\n`).join('');
    const key = path.basename(file);
    const prev = this.queues.get(key) ?? Promise.resolve();
    const next = prev
      .then(async () => {
        await fs.mkdir(this.dir, { recursive: true, mode: 0o700 });
        const size = await fs.stat(file).then((s) => s.size, () => 0);
        if (size > 0 && size + Buffer.byteLength(entry) > this.maxBytes) await fs.rename(file, `${file}.1`);
        await fs.appendFile(file, entry, { mode: 0o600 });
      })
      .catch((err) => this.onError(err));
    this.queues.set(key, next);
    void next.then(() => {
      if (this.queues.get(key) === next) this.queues.delete(key);
    });
  }

  /** Waits for every write so far. */
  async flush(): Promise<void> {
    await Promise.all([...this.queues.values()]);
  }

  /** The last [maxLines] lines of [login]'s log, oldest first (empty if they have none). */
  async read(login: string, maxLines = 2000): Promise<string[]> {
    const file = this.file(login);
    await this.queues.get(path.basename(file));
    const read = (f: string) => fs.readFile(f, 'utf8').then((s) => s.split('\n').filter(Boolean), () => [] as string[]);
    let lines = await read(file);
    if (lines.length < maxLines) lines = [...(await read(`${file}.1`)), ...lines];
    return lines.slice(-maxLines);
  }

  /** Deletes [login]'s log. */
  async remove(login: string): Promise<void> {
    const file = this.file(login);
    await this.queues.get(path.basename(file));
    for (const f of [file, `${file}.1`]) await fs.rm(f, { force: true });
  }

  /** Every student with a log, most recently active first. */
  async list(): Promise<StudentLogInfo[]> {
    await this.flush();
    const names = await fs.readdir(this.dir).catch(() => [] as string[]);
    const out: StudentLogInfo[] = [];
    for (const n of names) {
      const m = /^([a-z0-9-]+)\.log$/.exec(n);
      if (!m) continue;
      const st = await fs.stat(path.join(this.dir, n)).catch(() => undefined);
      if (st) out.push({ login: m[1], lastWrite: st.mtimeMs, bytes: st.size });
    }
    return out.sort((a, b) => b.lastWrite - a.lastWrite || a.login.localeCompare(b.login));
  }
}
