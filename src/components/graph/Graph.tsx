import { useEffect, useId, useMemo, useRef, useState, type JSX } from 'react';
import styles from './graph.module.css';

export type Series = { name: string; unit?: string; /** [seconds, value], in time order. */ points: [number, number][]; /** A goal line: drawn dashed, in ink instead of a color. */ goal?: boolean; /** Left out of the legend and the readout, like the other side of a window. */ unlisted?: boolean; /** For a line drawn as a share of something: what to multiply by to read out the real number. */ real?: { times: number; unit: string } };
/** Something that's one of a few states over time: a bar with a segment per state. */
export type Band = { name: string; points: [number, string | boolean][] };

type Props = {
  series: Series[];
  bands?: Band[];
  /** Fixed ends, for a graph that redraws while something runs. */
  seconds?: number;
  min?: number;
  max?: number;
  height?: number;
  label: string;
  /** Offers the numbers as a table (a finished run, not a live graph). */
  table?: boolean;
  /** The moment a simulator is at: lines are drawn up to here. */
  now?: number;
  /** Pointing at the graph picks a moment (undefined: stopped pointing). */
  onPoint?: (t: number | undefined) => void;
};

/** Validated for this order on the dark surface (four lines at most; callers split bigger sets). */
const COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500'];
const LEFT = 46;
const RIGHT = 12;
const TOP = 10;
const BOTTOM = 24;
const BAND = 22;

/** Round numbers for an axis: 1, 2 or 5 times a power of ten. */
function ticks(min: number, max: number, count: number): number[] {
  const raw = (max - min) / count || 1;
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * size).find((s) => s >= raw * 0.999)!;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

const show = (v: number): string => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : (Math.round(v * 100) / 100 + 0).toFixed(2)); // + 0: never "-0.00"
/** The last value at or before t: what the robot logged most recently. */
const at = <T,>(points: [number, T][], t: number): T | undefined => {
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] <= t + 1e-9) lo = mid + 1;
    else hi = mid;
  }
  return points[lo - 1]?.[1];
};

/** Lines over time on one axis, with a crosshair that reads every line at once (mouse, touch or arrow keys). */
export default function Graph({ series, bands = [], seconds, min, max, height = 200, label, table, now, onPoint }: Props): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [cursor, setOwn] = useState<number>();
  const setCursor = (t: number | undefined) => {
    setOwn(t);
    onPoint?.(t);
  };
  const id = useId();
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => e.contentRect.width && setWidth(Math.round(e.contentRect.width)));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);

  const end = seconds ?? Math.max(0.1, ...series.map((s) => s.points.at(-1)?.[0] ?? 0), ...bands.map((b) => b.points.at(-1)?.[0] ?? 0));
  const [lo, hi] = useMemo(() => {
    const values = series.flatMap((s) => s.points.map((p) => p[1])).filter(Number.isFinite);
    let a = min ?? values.reduce((x, y) => Math.min(x, y), 0);
    let b = max ?? values.reduce((x, y) => Math.max(x, y), 0);
    if (a === b) b = a + 1;
    if (max === undefined) b += (b - a) * 0.06;
    if (min === undefined && a < 0) a -= (b - a) * 0.06;
    return [a, b];
  }, [series, min, max]);

  const plot = series.length ? height : 0;
  const total = TOP + plot + bands.length * (BAND + 6) + BOTTOM;
  const x = (t: number) => LEFT + (Math.min(t, end) / end) * (width - LEFT - RIGHT);
  const y = (v: number) => TOP + plot - ((v - lo) / (hi - lo)) * plot;
  const lines = useMemo(() => {
    let color = 0;
    return series.map((s) => ({
      ...s,
      color: s.goal ? 'var(--graph-ink)' : COLORS[color++ % COLORS.length],
      d: s.points.map(([t, v], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join(''),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- x and y change only with these
  }, [series, width, end, lo, hi, plot]);

  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setCursor(Math.max(0, Math.min(end, ((clientX - r.left - LEFT) / (width - LEFT - RIGHT)) * end)));
  };

  return (
    <figure className={styles.graph}>
      {lines.length > 0 && (
        <figcaption className={styles.legend}>
          {lines.filter((s) => !s.unlisted).map((s) => (
            <span key={s.name}>
              <svg width="18" height="8" aria-hidden>
                <line x1="0" x2="18" y1="4" y2="4" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.goal ? '4 3' : undefined} />
              </svg>
              {s.name}
              {s.unit ? ` (${s.unit})` : ''}
            </span>
          ))}
        </figcaption>
      )}
      <div
        ref={box}
        className={styles.plot}
        tabIndex={0}
        role="img"
        aria-label={label}
        onPointerMove={(e) => move(e.clientX)}
        onPointerLeave={() => setCursor(undefined)}
        onBlur={() => setCursor(undefined)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setCursor(Math.max(0, Math.min(end, (cursor ?? now ?? 0) + (step * end) / 50)));
        }}>
        <svg width={width} height={total} aria-hidden>
          {plot > 0 &&
            ticks(lo, hi, Math.max(3, Math.floor(plot / 40))).map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} className={v === 0 ? styles.zero : styles.grid} />
                <text x={LEFT - 8} y={y(v)} dy="0.32em" textAnchor="end" className={styles.tick}>
                  {show(v)}
                </text>
              </g>
            ))}
          {ticks(0, end, Math.max(2, Math.floor(width / 110))).map((t) => (
            <text key={t} x={x(t)} y={total - 8} textAnchor={t === 0 ? 'start' : x(t) > width - 30 ? 'end' : 'middle'} className={styles.tick}>
              {show(t)} s
            </text>
          ))}
          <clipPath id={id}>
            <rect x={LEFT} y={TOP - 2} width={Math.max(0, (now === undefined ? width - RIGHT : x(now)) - LEFT)} height={plot + 4} />
          </clipPath>
          <clipPath id={`${id}-all`}>
            <rect x={LEFT} y={TOP - 2} width={Math.max(0, width - RIGHT - LEFT)} height={plot + 4} />
          </clipPath>
          {/* A goal is known from the start, so it's never hidden. */}
          {[...lines].sort((a, b) => Number(!!b.goal) - Number(!!a.goal)).map((s) => (
            <g key={s.name} clipPath={s.goal && now !== undefined ? `url(#${id}-all)` : `url(#${id})`}>
              <path
                key={s.name}
                d={s.d}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeDasharray={s.goal ? '5 4' : undefined}
              />
            </g>
          ))}
          {bands.map((b, row) => {
            const top = TOP + plot + 6 + row * (BAND + 6);
            const runs = b.points.filter((p, i) => !i || p[1] !== b.points[i - 1][1]);
            return (
              <g key={b.name}>
                {runs.map(([t, v], i) => {
                  const from = x(t);
                  const to = x(runs[i + 1]?.[0] ?? end);
                  const w = Math.max(0, to - from - 2);
                  const text = typeof v === 'boolean' ? (v ? b.name : '') : v;
                  return (
                    <g key={t}>
                      <rect x={from} y={top} width={w} height={BAND} rx="4" className={v === false ? styles.off : styles.on} />
                      {w > text.length * 7.5 + 8 && (
                        <text x={from + 7} y={top + BAND / 2} dy="0.34em" className={styles.state}>
                          {text}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
          {now !== undefined && now < end && cursor === undefined && <line x1={x(now)} x2={x(now)} y1={TOP} y2={total - BOTTOM} className={styles.cursor} />}
          {cursor !== undefined && <line x1={x(cursor)} x2={x(cursor)} y1={TOP} y2={total - BOTTOM} className={styles.cursor} />}
          {cursor !== undefined &&
            lines.map((s) => {
              const v = at(s.points, cursor);
              return v === undefined || v < lo || v > hi ? null : <circle key={s.name} cx={x(cursor)} cy={y(v)} r="4" fill={s.color} className={styles.dot} />;
            })}
        </svg>
        {cursor !== undefined && (
          <div className={styles.tip} style={x(cursor) > width / 2 ? { right: width - x(cursor) + 10 } : { left: x(cursor) + 10 }}>
            <strong>{cursor.toFixed(2)} s</strong>
            {lines.filter((s) => !s.unlisted).map((s) => {
              const v = at(s.points, cursor);
              return (
                v !== undefined && (
                  <span key={s.name}>
                    <i style={{ background: s.color }} /> {s.name}: {show(v * (s.real?.times ?? 1))} {s.real?.unit ?? s.unit ?? ''}
                  </span>
                )
              );
            })}
            {bands.map((b) => {
              const v = at(b.points, cursor);
              return v !== undefined && <span key={b.name}>{b.name}: {String(v)}</span>;
            })}
          </div>
        )}
      </div>
      {table && (
        <details className={styles.table}>
          <summary>Show the numbers</summary>
          <div>
            <table>
              <thead>
                <tr>
                  <th>Time (s)</th>
                  {[...series, ...bands].map((s) => (
                    <th key={s.name}>{s.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ticks(0, end, 10).map((t) => (
                  <tr key={t}>
                    <td>{show(t)}</td>
                    {series.map((s) => (
                      <td key={s.name}>{show(at(s.points, t) ?? NaN)}</td>
                    ))}
                    {bands.map((b) => (
                      <td key={b.name}>{String(at(b.points, t) ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}
