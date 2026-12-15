import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { COLORS } from '../../graph/Graph';
import { LOOP, rowsOf, Scheduler, type Program } from './model/scheduler';
import { Button, Choice, Controls, Note, Toggle } from './ui';
import s from './interactive.module.css';

type Props = {
  /** Ways to write it, in plain words. One is fine. */
  variants: (Program & { name: string })[];
  /** Things the reader switches on: "the flywheel is at speed". */
  conditions?: string[];
  seconds?: number;
};

const LABEL = 148;
const ROW = 26;

export default function CommandTimeline({ variants, conditions = [], seconds = 8 }: Props): JSX.Element {
  const [pick, setPick] = useState(variants[0].name);
  const program = variants.find((v) => v.name === pick)!;
  const buttons = useMemo(() => [...new Set(program.bindings.map((b) => b.button))], [program]);
  const rows = useMemo(() => rowsOf(program), [program]);
  const states = Object.keys(program.states ?? {});
  const scheduler = useRef(new Scheduler(program));
  const down = useRef<Record<string, boolean>>({});
  const presses = useRef<{ button: string; from: number; to?: number }[]>([]);
  const [held, setHeld] = useState<Record<string, boolean>>({});
  const [going, setGoing] = useState(false);
  // With a mouse you can only hold one button at a time, so lessons that need two start with clicks that stick.
  const [sticky, setSticky] = useState(conditions.length > 0 || (buttons.length > 1 && program.bindings.some((b) => b.how === 'onFalse')));
  const [, draw] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => e.contentRect.width && setWidth(Math.round(e.contentRect.width)));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);

  const clear = () => {
    scheduler.current = new Scheduler(program);
    presses.current = [];
    down.current = {};
    setHeld({});
    setGoing(false);
    draw((n) => n + 1);
  };
  useEffect(clear, [program]);

  // Time runs only while the reader is doing something, or a command they started is still going.
  useEffect(() => {
    if (!going) return;
    let frame = 0;
    let before = performance.now();
    let owed = 0;
    let quiet = 0;
    const tick = (now: number) => {
      owed += Math.min(0.1, (now - before) / 1000);
      before = now;
      for (; owed >= LOOP; owed -= LOOP) {
        scheduler.current.run(down.current);
        quiet = scheduler.current.idle && !buttons.some((b) => down.current[b]) ? quiet + LOOP : 0;
      }
      draw((n) => n + 1);
      if (quiet > 1 || scheduler.current.time >= seconds) setGoing(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [going, buttons, seconds]);

  const press = (button: string, on: boolean) => {
    if (!!down.current[button] === on) return;
    if (on && scheduler.current.time >= seconds) {
      clear();
    }
    down.current = { ...down.current, [button]: on };
    setHeld(down.current);
    if (on) presses.current.push({ button, from: scheduler.current.time });
    else {
      const p = presses.current.filter((x) => x.button === button).at(-1);
      if (p) p.to = scheduler.current.time;
    }
    setGoing(true);
  };
  const flip = (c: string) => press(c, !down.current[c]);

  const now = scheduler.current.time;
  const all = [...buttons, ...conditions, ...rows, ...states];
  const top = (name: string) => all.indexOf(name) * ROW + 4;
  const x = (t: number) => LABEL + (Math.min(t, seconds) / seconds) * (width - LABEL - 8);
  const height = all.length * ROW + 24;
  const running = scheduler.current.spans.filter((p) => p.to === undefined).map((p) => p.row);
  const changes = scheduler.current.history;

  return (
    <>
      {variants.length > 1 && (
        <Controls>
          <Choice label="Try" options={variants.map((v) => v.name)} value={pick} set={setPick} />
        </Controls>
      )}
      <div className={s.pads}>
        {buttons.map((b) => (
          <button
            key={b}
            type="button"
            className={s.pad}
            aria-pressed={!!held[b]}
            onPointerDown={(e) => {
              if (sticky) return press(b, !down.current[b]);
              e.currentTarget.setPointerCapture(e.pointerId);
              press(b, true);
            }}
            onPointerUp={() => !sticky && press(b, false)}
            onPointerCancel={() => !sticky && press(b, false)}
            onBlur={() => !sticky && press(b, false)}
            onKeyDown={(e) => {
              if (e.key !== ' ' && e.key !== 'Enter') return;
              e.preventDefault();
              if (!e.repeat) press(b, sticky ? !down.current[b] : true);
            }}
            onKeyUp={(e) => !sticky && (e.key === ' ' || e.key === 'Enter') && press(b, false)}
            onContextMenu={(e) => e.preventDefault()}>
            {b}
            <small>{!sticky ? 'hold or tap' : held[b] ? 'held: click to let go' : 'click to hold'}</small>
          </button>
        ))}
        {conditions.map((c) => (
          <button key={c} type="button" className={s.pad} aria-pressed={!!held[c]} onClick={() => flip(c)}>
            {c}
            <small>{held[c] ? 'true' : 'false'}</small>
          </button>
        ))}
        <Button onClick={clear}>Clear</Button>
      </div>
      <Toggle
        label="Clicked buttons stay down until I click them again"
        on={sticky}
        set={(v) => {
          for (const b of buttons) if (down.current[b]) press(b, false);
          setSticky(v);
        }}
      />
      <div ref={box} className={s.timeline} role="img" aria-label={`Timeline of ${rows.join(', ')} over ${seconds} seconds`}>
        <svg width={width} height={height}>
          {all.map((name, i) => (
            <g key={name}>
              {i > 0 && (i === buttons.length + conditions.length || i === all.length - states.length) && <line x1="0" x2={width} y1={top(name) - 2} y2={top(name) - 2} className={s.rule} />}
              <text x={LABEL - 10} y={top(name) + ROW / 2 - 2} dy="0.32em" textAnchor="end" className={s.rowName}>
                {name.length > 21 ? `${name.slice(0, 20)}…` : name}
              </text>
              <line x1={LABEL} x2={width - 8} y1={top(name) + ROW / 2 - 2} y2={top(name) + ROW / 2 - 2} className={s.track} />
            </g>
          ))}
          {Array.from({ length: seconds + 1 }, (_, t) => t).filter((t) => width > 420 || t % 2 === 0).map((t) => (
            <text key={t} x={x(t)} y={height - 6} textAnchor="middle" className={s.tick}>
              {t} s
            </text>
          ))}
          {presses.current.map((p, i) => (
            <rect key={i} x={x(p.from)} y={top(p.button) + 5} width={Math.max(3, x(p.to ?? now) - x(p.from))} height={ROW - 14} rx="3" className={s.held} />
          ))}
          {scheduler.current.spans.map((p, i) => {
            const to = p.to ?? now;
            const wide = Math.max(3, x(to) - x(p.from));
            return (
              <g key={`s${i}`}>
                <title>{`${p.row}: ${p.from.toFixed(2)} s to ${to.toFixed(2)} s${p.end ? `, ${p.end}` : ''}`}</title>
                <rect x={x(p.from)} y={top(p.row) + 1} width={wide} height={ROW - 6} rx="4" fill={COLORS[0]} />
                {p.end && (
                  <text x={x(to) + 4} y={top(p.row) + ROW / 2 - 2} dy="0.35em" className={p.end === 'finished' ? s.yes : s.no}>
                    {p.end === 'finished' ? '✓' : '✕'}
                  </text>
                )}
              </g>
            );
          })}
          {states.map((name) => {
            const runs = changes.filter((c, i) => !i || c.state[name] !== changes[i - 1].state[name]);
            return runs.map((c, i) => {
              const from = x(c.at);
              const wide = Math.max(2, x(runs[i + 1]?.at ?? now) - from - 2);
              return (
                <g key={`${name}${i}`}>
                  <title>{`${name}: ${c.state[name]}`}</title>
                  <rect x={from} y={top(name) + 1} width={wide} height={ROW - 6} rx="4" className={s.state} />
                  {wide > c.state[name].length * 9 + 2 && (
                    <text x={from + 6} y={top(name) + ROW / 2 - 2} dy="0.34em" className={s.stateName}>
                      {c.state[name]}
                    </text>
                  )}
                </g>
              );
            });
          })}
          {now > 0 && <line x1={x(now)} x2={x(now)} y1="0" y2={height - 20} className={s.now} />}
        </svg>
      </div>
      <p className={s.key}>
        <span className={s.yes}>✓</span> finished by itself · <span className={s.no}>✕</span> interrupted
      </p>
      <Note>{now === 0 ? 'Time starts when you press something.' : running.length ? `Running: ${running.join(', ')}` : 'Nothing is running.'}</Note>
    </>
  );
}
