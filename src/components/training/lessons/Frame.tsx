import { useEffect, useRef, useState, type JSX, type ReactNode, type RefObject } from 'react';
import sim from '../simulator/simulator.module.css';
import s from './lessons.module.css';

/** The box around a lesson's visual. What's inside is up to each lesson. */
export function Frame({ children, caption, box }: { children: ReactNode; caption?: ReactNode; box?: RefObject<HTMLElement> }): JSX.Element {
  return (
    <figure ref={box} className={`${sim.frame} ${s.frame}`} data-lesson-visual>
      <div className={s.inside}>{children}</div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** Buttons where exactly one is on. */
export function Choice<T extends string>({ label, options, value, set, code }: { label: string; options: [T, string][]; value: T; set: (v: T) => void; code?: boolean }): JSX.Element {
  return (
    <div className={s.choice} role="group" aria-label={label}>
      {options.map(([v, name]) => (
        <button key={v} type="button" aria-pressed={v === value} className={code ? s.code : undefined} onClick={() => set(v)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** Whether this person asked for less motion. Only for clicks and effects: pages are drawn ahead of time, with no window. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The same, for drawing. */
export function useCalm(): boolean {
  const [is, setIs] = useState(false);
  useEffect(() => setIs(calm()), []);
  return is;
}

/** Calls `step` with the seconds since the last frame while the box is on screen. Never runs for people who asked for less motion. */
export function useFrames(step: (dt: number) => void): RefObject<HTMLElement> {
  const box = useRef<HTMLElement>(null);
  const latest = useRef(step);
  latest.current = step;
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || calm()) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      latest.current(Math.min(0.1, Math.max(0, now - before) / 1000));
      before = now;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [seen]);
  return box;
}

/** A slider with its name in front and its value after. */
export function Slide({ name, min, max, step = 1, value, set, says, off }: { name: string; min: number; max: number; step?: number; value: number; set: (v: number) => void; /** The value in words, like "2.5 m". */ says: string; off?: boolean }): JSX.Element {
  return (
    <label className={s.slide} data-off={off || undefined}>
      <span className={s.named}>{name}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={off} aria-valuetext={says} onChange={(e) => set(Number(e.target.value))} />
      <span className={s.reading}>{says}</span>
    </label>
  );
}

/** What the visual is showing right now, in words. Room for two lines, so the page doesn't jump. */
export function Say({ children }: { children: ReactNode }): JSX.Element {
  return (
    <p className={s.say} aria-live="polite">
      {children}
    </p>
  );
}
