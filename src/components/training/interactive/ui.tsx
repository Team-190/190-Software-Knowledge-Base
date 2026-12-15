import clsx from 'clsx';
import { useCallback, useEffect, useId, useRef, useState, type JSX, type ReactNode } from 'react';
import s from './interactive.module.css';

/** The small set of controls every interactive is built from, so they all look and work the same. */
export function Slider({ label, value, set, min, max, step, unit = '', show }: { label: ReactNode; value: number; set: (v: number) => void; min: number; max: number; step: number; unit?: string; show?: (v: number) => string }): JSX.Element {
  const id = useId();
  const places = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const text = `${show ? show(value) : value.toFixed(places)}${unit && ` ${unit}`}`;
  return (
    <div className={s.slider}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => set(Number(e.target.value))} />
      <output htmlFor={id}>{text}</output>
    </div>
  );
}

export function Choice<T extends string>({ label, options, value, set }: { label: string; options: NoInfer<T | { value: T; label: string }>[]; value: T; set: (v: NoInfer<T>) => void }): JSX.Element {
  return (
    <div className={s.choice} role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {options.map((o) => {
          const { value: v, label: text } = typeof o === 'string' ? { value: o, label: o as string } : o;
          return (
            <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)}>
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toggle({ label, on, set }: { label: ReactNode; on: boolean; set: (v: boolean) => void }): JSX.Element {
  return (
    <label className={s.toggle}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Stat({ label, value, good }: { label: ReactNode; value: ReactNode; good?: boolean }): JSX.Element {
  return (
    <div className={s.stat}>
      <span>{label}</span>
      <strong>
        {good !== undefined && <i className={good ? s.yes : s.no}>{good ? '✓ ' : '✕ '}</i>}
        {value}
      </strong>
    </div>
  );
}

export const Controls = ({ children }: { children: ReactNode }): JSX.Element => <div className={s.controls}>{children}</div>;
export const Stats = ({ children }: { children: ReactNode }): JSX.Element => <div className={s.stats}>{children}</div>;
export const Note = ({ children }: { children: ReactNode }): JSX.Element => (
  <p className={s.note} aria-live="polite">
    {children}
  </p>
);
export const Button = ({ children, onClick, main, disabled }: { children: ReactNode; onClick: () => void; main?: boolean; disabled?: boolean }): JSX.Element => (
  <button type="button" className={clsx(s.button, main && s.main)} onClick={onClick} disabled={disabled}>
    {children}
  </button>
);

/** Play, pause and scrub through something that's already worked out. Jumps to the end for readers who asked for less motion. */
export function usePlayback(seconds: number): { t: number; playing: boolean; set: (t: number) => void; play: () => void; bar: JSX.Element } {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const at = useRef(0);
  at.current = t;
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let before: number | undefined;
    const tick = (now: number) => {
      const next = Math.min(seconds, at.current + (before === undefined ? 0 : (now - before) / 1000));
      before = now;
      setT(next);
      if (next >= seconds) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, seconds]);
  const set = useCallback((v: number) => {
    setPlaying(false);
    setT(v);
  }, []);
  const play = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setT(seconds);
    if (at.current >= seconds) setT((at.current = 0));
    setPlaying(true);
  }, [seconds]);
  const bar = (
    <div className={s.playback}>
      <Button main onClick={() => (playing ? setPlaying(false) : play())}>
        {playing ? '❚❚ Pause' : t >= seconds ? '↻ Again' : '▶ Play'}
      </Button>
      <input type="range" aria-label="Time" min={0} max={seconds} step={0.02} value={t} aria-valuetext={`${t.toFixed(1)} seconds`} onChange={(e) => set(Number(e.target.value))} />
      <output>{t.toFixed(1)} s</output>
    </div>
  );
  return { t, playing, set, play, bar };
}
