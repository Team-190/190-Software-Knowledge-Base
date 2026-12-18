import { Fragment, useCallback, useEffect, useId, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import Graph, { type Band, type Series } from '../../graph/Graph';
import s from './simulator.module.css';

export type Field = { label: string; start: number; min?: number; max: number; step: number; unit?: string };
export type Values = Record<string, number>;

/** A number you type, or nudge with − and +. Keeps the last good number while something else is being typed. */
export function NumberBox({ field, value, set, now, locked }: { field: Field; value: number; set: (v: number) => void; /** The one being talked about. */ now?: boolean; locked?: boolean }): JSX.Element {
  const { label, min = 0, max, step, unit } = field;
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const places = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const put = (v: number) => set(Number(Math.max(min, Math.min(max, v)).toFixed(6)));
  const nudge = (by: number) => {
    setDraft(undefined);
    put(value + by * step);
  };
  return (
    <div className={s.row} data-now={now || undefined} data-locked={locked || undefined}>
      <label htmlFor={id}>{label}</label>
      <div className={s.number}>
        <button type="button" tabIndex={-1} aria-label={`Less ${label}`} disabled={locked || value <= min} onClick={() => nudge(-1)}>
          −
        </button>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          disabled={locked}
          autoComplete="off"
          value={draft ?? value.toFixed(places)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setDraft(e.target.value);
            const v = Number(e.target.value.replace(',', '.'));
            if (e.target.value.trim() && Number.isFinite(v) && v >= min && v <= max) put(v);
          }}
          onBlur={(e) => {
            const v = Number(e.target.value.replace(',', '.'));
            if (draft !== undefined && e.target.value.trim() && Number.isFinite(v)) put(v);
            setDraft(undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              nudge(e.key === 'ArrowUp' ? 1 : -1);
            } else if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        <button type="button" tabIndex={-1} aria-label={`More ${label}`} disabled={locked || value >= max} onClick={() => nudge(1)}>
          +
        </button>
      </div>
      <span>{locked ? <span role="img" aria-label="locked">🔒</span> : unit}</span>
    </div>
  );
}

export function Check({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }): JSX.Element {
  return (
    <label className={s.check}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** The numbers of a simulator, and the boxes to change them. */
export function useFields(fields: Record<string, Field>): { values: Values; boxes: JSX.Element[]; set: (name: string, v: number) => void } {
  const [values, setValues] = useState<Values>(() => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.start])));
  const set = useCallback((name: string, v: number) => setValues((all) => ({ ...all, [name]: v })), []);
  return { values, set, boxes: Object.entries(fields).map(([k, f]) => <NumberBox key={k} field={f} value={values[k]} set={(v) => set(k, v)} />) };
}

export type Plot = { series: Series[]; bands?: Band[]; min?: number; max?: number; height?: number; label: string };
type Props = {
  seconds: number;
  /** Changes whenever something was changed, which runs it again from the start. */
  run: unknown;
  plots: Plot[];
  /** The mechanism at one moment. */
  draw: (t: number) => ReactNode;
  /** Numbers under the drawing at one moment. */
  say?: (t: number) => string;
  /** Puts the boxes under the mechanism instead of beside it, for when there are many. */
  wide?: boolean;
  /** More graphs of the same run, under the boxes, and a line about them. */
  more?: { title: string; plots: Plot[]; note?: string };
  /** Moves those right under the first graph. */
  lift?: boolean;
  children: ReactNode;
};

/**
 * One run of something, shown twice in step: as lines on a graph and as the moving thing itself. It plays
 * when it's scrolled to, and again after every change. Pointing at the graph shows that moment.
 */
export default function Bench({ seconds, run, plots, draw, say, wide, more, lift, children }: Props): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pointed, setPointed] = useState<number>();
  const [seen, setSeen] = useState(false);
  const clock = useRef(0);
  const first = useRef(true);

  const start = useCallback(
    (force?: boolean) => {
      const still = !force && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      clock.current = still ? seconds : 0;
      setT(clock.current);
      setPlaying(!still);
    },
    [seconds],
  );
  // Only runs once it's well onto the screen. (It can be taller than the screen, so not a share of it.)
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '-30% 0px -12%' });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => {
    if (first.current && !seen) return;
    first.current = false;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a change starts it over; scrolling back doesn't
  }, [run, start, seen && first.current]);
  useEffect(() => {
    if (!playing || !seen) return;
    let frame = 0;
    let before: number | undefined;
    const tick = (now: number) => {
      clock.current = Math.min(seconds, clock.current + (before === undefined ? 0 : Math.min(0.1, (now - before) / 1000)));
      before = now;
      setT(clock.current);
      if (clock.current >= seconds) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, seen, seconds]);

  // The first graph sticks just under the site's header, which wraps on small screens and is hidden in the IDE.
  const [header, setHeader] = useState(0);
  useEffect(() => {
    if (!wide) return;
    const bar = document.querySelector('.navbar');
    const measure = () => setHeader(bar instanceof HTMLElement ? bar.offsetHeight : 0);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [wide]);

  const at = pointed ?? t;
  const extra = more && (
    <div className={s.more}>
      <h4>{more.title}</h4>
      {more.plots.map((p) => (
        <Graph key={p.label} {...p} seconds={seconds} now={t} onPoint={setPointed} />
      ))}
      {more.note && <p>{more.note}</p>}
    </div>
  );
  return (
    <div ref={box} className={s.bench} style={wide ? ({ '--header': `${header}px` } as CSSProperties) : undefined}>
      {plots.map((p, i) => (
        <Fragment key={p.label}>
          <div className={wide && i === 0 ? s.follow : undefined}>
            <Graph {...p} seconds={seconds} now={t} onPoint={setPointed} />
          </div>
          {lift && i === 0 && extra}
        </Fragment>
      ))}
      <div className={s.below} data-wide={wide || undefined}>
        <div className={s.stage}>
          {draw(at)}
          <div className={s.clock}>
            <button type="button" onClick={() => (playing ? setPlaying(false) : t >= seconds ? start(true) : setPlaying(true))}>
              {playing ? '❚❚ Pause' : t >= seconds ? '↻ Play again' : '▶ Play'}
            </button>
            <output>
              {at.toFixed(1)} s{say && <> · {say(at)}</>}
            </output>
          </div>
        </div>
        <div className={wide ? undefined : s.fields}>{children}</div>
      </div>
      {!lift && extra}
    </div>
  );
}

/** The sample at a moment, for runs with evenly spaced samples. */
export const sampleAt = <T,>(all: T[], t: number, seconds: number): T => all[Math.max(0, Math.min(all.length - 1, Math.round((t / seconds) * (all.length - 1))))];

