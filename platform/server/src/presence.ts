import fs from 'node:fs';
import path from 'node:path';
import type { FastifyBaseLogger } from 'fastify';
import WebSocket from 'ws';
import { sessionIssuedAt, SESSION_MAX_AGE_SECONDS, type Session } from './session.js';

/** Seen this recently (or with a socket open): shown as active. */
export const ACTIVE_MS = 2 * 60_000;
/** Not seen for this long and no socket open: logged as gone offline and dropped from the list. */
export const OFFLINE_MS = 10 * 60_000;

/** The close code the IDE takes as "you were signed out": it shows the sign-in page. */
export const SIGNED_OUT_CLOSE = 4401;

type Person = {
  login: string;
  name: string;
  mentor: boolean;
  ip?: string;
  /** When this stretch of being online started (Unix ms). */
  since: number;
  lastSeen: number;
  projects: Set<string>;
  sockets: Set<WebSocket>;
};

export type PersonInfo = {
  login: string;
  name: string;
  mentor: boolean;
  ip?: string;
  since: number;
  lastSeen: number;
  active: boolean;
  projects: string[];
  connections: number;
};

/**
 * Who is using the server now, and who was signed out by an admin.
 *
 * Sessions are signed cookies, so there is no list of them: a person is "on" from their first
 * request until OFFLINE_MS after their last one (with no socket open). Every change is logged
 * through the server's own logger, so it lands in the same log as everything else, with
 * `event: "session"` and the login on each line.
 *
 * Signing someone out ([kick]) records the time: any session cookie issued before it is refused
 * from then on. They can sign in again with GitHub. The times are saved in [file] (when given), so
 * a restart doesn't undo it.
 */
export class Presence {
  private readonly people = new Map<string, Person>();
  private readonly signedOut = new Map<string, number>();
  private readonly sweeper: NodeJS.Timeout;
  /** Set by the server: each line also goes to that person's own log (student-log.ts). */
  onPersonLog?: (login: string, text: string, project?: string) => void;

  constructor(
    private readonly log: FastifyBaseLogger,
    private readonly file?: string,
    private readonly now: () => number = Date.now,
  ) {
    this.load();
    this.sweeper = setInterval(() => this.sweep(), 30_000);
    this.sweeper.unref();
  }

  /** A `session:` line in the server's log, and in [login]'s own log (without "session: <login>"). */
  private note(level: 'info' | 'warn', fields: Record<string, unknown> & { login: string }, text: string): void {
    this.log[level]({ event: 'session', ...fields }, `session: ${fields.login} ${text}`);
    this.onPersonLog?.(fields.login, text);
  }

  private key(login: string): string {
    return login.toLowerCase();
  }

  private load(): void {
    if (!this.file) return;
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Record<string, number>;
      for (const [login, at] of Object.entries(saved)) if (typeof at === 'number') this.signedOut.set(login, at);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') this.log.warn({ err: String(err) }, `couldn't read ${this.file}`);
    }
  }

  private save(): void {
    if (!this.file) return;
    // A cookie older than this has expired anyway.
    const oldest = this.now() - SESSION_MAX_AGE_SECONDS * 1000;
    for (const [login, at] of this.signedOut) if (at < oldest) this.signedOut.delete(login);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp-${process.pid}`;
      fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.signedOut), null, 2) + '\n', { mode: 0o600 });
      fs.renameSync(tmp, this.file);
    } catch (err) {
      this.log.warn({ err: String(err) }, `couldn't save ${this.file}: a restart would let signed-out sessions back in`);
    }
  }

  /** False for a session issued before its person was signed out. */
  valid(s: Session): boolean {
    const at = this.signedOut.get(this.key(s.login));
    return at === undefined || sessionIssuedAt(s) > at;
  }

  /** A request from a signed-in person. [project]: the workspace it was for, if any. */
  seen(s: Session, ip?: string, project?: string): void {
    const k = this.key(s.login);
    const t = this.now();
    let p = this.people.get(k);
    if (!p) {
      p = { login: s.login, name: s.name, mentor: s.mentor, ip, since: t, lastSeen: t, projects: new Set(), sockets: new Set() };
      this.people.set(k, p);
      this.note('info', { login: s.login, ip, mentor: s.mentor }, `is online${ip ? ` (${ip})` : ''}`);
    }
    p.lastSeen = t;
    if (ip) p.ip = ip;
    if (project && !p.projects.has(project)) {
      p.projects.add(project);
      this.log.info({ event: 'session', login: s.login, project }, `session: ${s.login} opened ${project}`);
      this.onPersonLog?.(s.login, 'opened the project', project);
    }
  }

  /** A websocket of theirs (console, Driver Station, AdvantageScope, IntelliSense) opened. */
  attach(s: Session, sock: WebSocket, project?: string): void {
    this.seen(s, undefined, project);
    const p = this.people.get(this.key(s.login))!;
    p.sockets.add(sock);
    sock.on('close', () => {
      p.sockets.delete(sock);
      p.lastSeen = this.now();
    });
  }

  signedIn(s: Pick<Session, 'login' | 'mentor'>, ip?: string): void {
    this.note('info', { login: s.login, ip, mentor: s.mentor }, `signed in with GitHub${ip ? ` (${ip})` : ''}`);
  }

  refused(login: string, ip?: string, why = "isn't in the organization"): void {
    this.note('warn', { login, ip }, `tried to sign in but ${why}`);
  }

  /** They signed out themselves. */
  signedOff(s: Session): void {
    this.note('info', { login: s.login }, `signed out`);
    this.drop(this.key(s.login));
  }

  /**
   * Signs [login] out now: their cookies stop working and their open sockets close. Returns
   * whether they were on. The server saves and closes their workspaces ([onKick] in server.ts).
   */
  kick(login: string, by: string): boolean {
    const k = this.key(login);
    this.signedOut.set(k, this.now());
    this.save();
    const p = this.people.get(k);
    for (const sock of p?.sockets ?? []) sock.close(SIGNED_OUT_CLOSE, 'signed out by a mentor');
    this.people.delete(k);
    this.note('warn', { login, by }, `was signed out by ${by}`);
    return Boolean(p);
  }

  private drop(k: string): void {
    this.people.delete(k);
  }

  list(): PersonInfo[] {
    const t = this.now();
    return [...this.people.values()]
      .map((p) => ({
        login: p.login,
        name: p.name,
        mentor: p.mentor,
        ip: p.ip,
        since: p.since,
        lastSeen: p.sockets.size ? t : p.lastSeen,
        active: p.sockets.size > 0 || t - p.lastSeen < ACTIVE_MS,
        projects: [...p.projects].sort(),
        connections: p.sockets.size,
      }))
      .sort((a, b) => a.login.localeCompare(b.login));
  }

  /** Logs and forgets whoever has gone quiet. */
  sweep(): void {
    const t = this.now();
    for (const [k, p] of this.people) {
      if (p.sockets.size === 0 && t - p.lastSeen >= OFFLINE_MS) {
        const minutes = Math.round((t - p.since) / 60_000);
        this.note('info', { login: p.login, minutes }, `went offline (on for ${minutes} min)`);
        this.drop(k);
      }
    }
  }

  dispose(): void {
    clearInterval(this.sweeper);
  }
}
