/**
 * A small copy of WPILib's CommandScheduler (Commands v2) for the command timeline: the same order of
 * work each loop, requirements, interruptions, default commands and trigger bindings.
 */
export type Command =
  /** Does something. Without `once` or `for` it runs until something stops it. */
  | { name: string; on?: string; once?: boolean; for?: number; sets?: Record<string, string>; after?: Record<string, string> }
  | { sequence: Command[] }
  | { parallel: Command[] }
  | { race: Command[] }
  /** Ends when its first command does. */
  | { deadline: Command[] }
  | { wait: number }
  /** Waits until a switch on the panel is on. */
  | { until: string };

export type Binding = { button: string; how: 'whileTrue' | 'onTrue' | 'onFalse' | 'toggleOnTrue'; run: Command };
export type Program = { bindings: Binding[]; /** Subsystem -> what it does when nothing else uses it. */ defaults?: Record<string, Command>; /** States at the start. */ states?: Record<string, string> };

export type Span = { row: string; from: number; to?: number; end?: 'finished' | 'interrupted' };
export type Step = { at: number; state: Record<string, string> };

export const LOOP = 0.02;

type Live = { start(): void; step(): void; done(): boolean; stop(cut: boolean): void };
type Entry = { live: Live; needs: Set<string>; byDefault: boolean };

const needsOf = (c: Command): string[] =>
  'name' in c ? (c.on ? [c.on] : []) : 'sequence' in c ? c.sequence.flatMap(needsOf) : 'parallel' in c ? c.parallel.flatMap(needsOf) : 'race' in c ? c.race.flatMap(needsOf) : 'deadline' in c ? c.deadline.flatMap(needsOf) : [];

/** The rows a program can draw, in the order they first appear. */
export function rowsOf(p: Program): string[] {
  const names = (c: Command): string[] =>
    'name' in c ? [c.name] : 'sequence' in c ? c.sequence.flatMap(names) : 'parallel' in c ? c.parallel.flatMap(names) : 'race' in c ? c.race.flatMap(names) : 'deadline' in c ? c.deadline.flatMap(names) : [label(c)];
  return [...new Set([...Object.values(p.defaults ?? {}).flatMap(names), ...p.bindings.flatMap((b) => names(b.run))])];
}
const label = (c: { wait: number } | { until: string }): string => ('wait' in c ? `Wait ${c.wait} s` : `Wait until ${c.until}`);

export class Scheduler {
  loop = 0;
  spans: Span[] = [];
  state: Record<string, string>;
  history: Step[] = [];
  private running: Entry[] = [];
  private was: Record<string, boolean> = {};
  private toggled = new Map<Binding, Entry>();
  private bound = new Map<Binding, Entry>();
  private down: Record<string, boolean> = {};
  private readonly program: Program;

  constructor(program: Program) {
    this.program = program;
    this.state = { ...program.states };
    this.history.push({ at: 0, state: this.state });
  }

  get time(): number {
    return this.loop * LOOP;
  }

  /** Nothing but default commands is running. */
  get idle(): boolean {
    return this.running.every((e) => e.byDefault);
  }

  /** One 20 ms loop, with what's held down and switched on during it. */
  run(down: Record<string, boolean>): void {
    this.down = down;
    for (const b of this.program.bindings) {
      const now = !!down[b.button];
      const before = !!this.was[b.button];
      if (b.how === 'whileTrue') {
        if (now && !before) this.start(b);
        else if (!now && before) this.cancel(this.bound.get(b));
      } else if (b.how === 'onTrue' ? now && !before : b.how === 'onFalse' ? !now && before : false) this.start(b);
      else if (b.how === 'toggleOnTrue' && now && !before) {
        const at = this.toggled.get(b);
        if (at && this.running.includes(at)) this.cancel(at);
        else this.toggled.set(b, this.start(b));
      }
    }
    this.was = { ...down };
    for (const e of [...this.running]) {
      if (!this.running.includes(e)) continue;
      e.live.step();
      if (e.live.done()) {
        this.running = this.running.filter((x) => x !== e);
        e.live.stop(false);
      }
    }
    for (const [subsystem, command] of Object.entries(this.program.defaults ?? {})) {
      if (!this.running.some((e) => e.needs.has(subsystem))) this.schedule(command, true);
    }
    this.loop++;
  }

  private start(b: Binding): Entry {
    const old = this.bound.get(b);
    // Scheduling a command that's already running does nothing.
    if (old && this.running.includes(old)) return old;
    const e = this.schedule(b.run, false);
    this.bound.set(b, e);
    return e;
  }

  private schedule(command: Command, byDefault: boolean): Entry {
    const needs = new Set(needsOf(command));
    for (const other of [...this.running]) if ([...other.needs].some((n) => needs.has(n))) this.cancel(other);
    const e = { live: this.make(command), needs, byDefault };
    this.running.push(e);
    e.live.start();
    return e;
  }

  private cancel(e: Entry | undefined): void {
    if (!e || !this.running.includes(e)) return;
    this.running = this.running.filter((x) => x !== e);
    e.live.stop(true);
  }

  private set(values: Record<string, string> | undefined): void {
    if (!values) return;
    this.state = { ...this.state, ...values };
    this.history.push({ at: this.time, state: this.state });
  }

  private make(c: Command): Live {
    if ('sequence' in c) {
      const all = c.sequence.map((x) => this.make(x));
      let i = 0;
      return {
        start: () => {
          i = 0;
          all[0]?.start();
        },
        step: () => {
          if (i >= all.length) return;
          all[i].step();
          if (all[i].done()) {
            all[i].stop(false);
            all[++i]?.start();
          }
        },
        done: () => i >= all.length,
        stop: (cut) => {
          if (cut && i < all.length) all[i].stop(true);
        },
      };
    }
    if ('parallel' in c || 'race' in c || 'deadline' in c) {
      const kind = 'parallel' in c ? 'parallel' : 'race' in c ? 'race' : 'deadline';
      const all = ('parallel' in c ? c.parallel : 'race' in c ? c.race : c.deadline).map((x) => ({ live: this.make(x), on: false }));
      let over = false;
      return {
        start: () => {
          over = false;
          for (const x of all) {
            x.live.start();
            x.on = true;
          }
        },
        step: () => {
          for (const [i, x] of all.entries()) {
            if (!x.on) continue;
            x.live.step();
            if (!x.live.done()) continue;
            if (kind === 'race') over = true;
            else {
              x.live.stop(false);
              x.on = false;
              if (kind === 'deadline' && i === 0) over = true;
            }
          }
        },
        done: () => (kind === 'parallel' ? all.every((x) => !x.on) : over),
        // A race ends each of its commands by asking that command if it was done.
        stop: (cut) => {
          for (const x of all) if (x.on) x.live.stop(kind === 'race' && !cut ? !x.live.done() : true);
        },
      };
    }
    const row = 'name' in c ? c.name : label(c);
    const limit = 'wait' in c ? c.wait : 'name' in c ? c.for : undefined;
    let from = 0;
    let span: Span;
    return {
      start: () => {
        from = this.loop;
        span = { row, from: this.time };
        this.spans.push(span);
        if ('name' in c) this.set(c.sets);
      },
      step: () => {},
      done: () => ('until' in c ? !!this.down[c.until] : 'name' in c && c.once ? true : limit !== undefined && (this.loop - from) * LOOP >= limit - 1e-9),
      stop: (cut) => {
        span.to = this.time;
        span.end = cut ? 'interrupted' : 'finished';
        if ('name' in c) this.set(c.after);
      },
    };
  }
}
