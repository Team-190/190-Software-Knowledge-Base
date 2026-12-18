import type { JSX, ReactNode } from 'react';
import { BLUE, DIM, INK, Text } from '../figure/art';
import s from './lessons.module.css';

export type Bar = { from: number; to: number; text?: string; color?: string; /** Waiting, or not doing anything yet. */ idle?: boolean };
/** Who is doing what, when: one row per thing, time going right. */
export function Timeline({ rows, seconds, marks = [], now, 'aria-label': label, start, children, left = 8 }: { rows: { name: string; bars: Bar[] }[]; seconds: number; /** Lines across every row. */ marks?: { at: number; text: string; color?: string }[]; now?: number; 'aria-label': string; /** What happens at the very left. */ start?: string; children?: ReactNode; left?: number }): JSX.Element {
  const X = (t: number) => left + (Math.max(0, Math.min(seconds, t)) / seconds) * (322 - left);
  const top = start || marks.length ? 26 : 8;
  const high = top + rows.length * 50 + 4;
  return (
    <svg viewBox={`0 0 330 ${high}`} className={s.art} role="img" aria-label={label}>
      {start && <Text x={X(0)} y={14} text={start} color="#fff" bold />}
      {rows.map((row, i) => {
        const y = top + i * 50;
        return (
          <g key={row.name}>
            <Text x={X(0)} y={y + 12} text={row.name} />
            <rect x={X(0)} y={y + 18} width={X(seconds) - X(0)} height="24" rx="4" fill="#1b1c1e" />
            {row.bars
              .filter((b) => b.to > b.from)
              .map((b) => (
                <g key={b.from}>
                  <rect x={X(b.from)} y={y + 18} width={Math.max(3, X(b.to) - X(b.from))} height="24" rx="4" fill={b.idle ? '#2e3136' : (b.color ?? BLUE)} fillOpacity={b.idle ? 1 : 0.45} stroke={b.idle ? DIM : (b.color ?? BLUE)} strokeWidth="1.5" strokeDasharray={b.idle ? '4 3' : undefined} />
                  {b.text && X(b.to) - X(b.from) > b.text.length * 6 && <Text x={X(b.from) + 7} y={y + 34.5} text={b.text} bold={!b.idle} color={b.idle ? INK : '#fff'} />}
                </g>
              ))}
          </g>
        );
      })}
      {marks.map((m) => (
        <g key={m.text}>
          <path d={`M${X(m.at)} 18V${high}`} stroke={m.color ?? INK} strokeWidth="1.5" strokeDasharray="4 4" />
          <Text x={X(m.at)} y={14} text={m.text} middle={m.at < seconds * 0.85} end={m.at >= seconds * 0.85} color={m.color ?? INK} bold />
        </g>
      ))}
      {now !== undefined && <path d={`M${X(now)} ${top}V${high}`} stroke="#fff" strokeWidth="2" />}
      {children}
    </svg>
  );
}
