import type { JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import s from '../lessons.module.css';

const LIMIT = 39;
// StackUp's roller current while intaking, every 20 ms for 2 s: a start-up spike, then empty, then coral at 1.2 s. Negative: the
// intake voltage is negative. Made up.
export const AMPS = Array.from({ length: 100 }, (_, i) => {
  const t = i * 0.02;
  const start = -70 * Math.exp(-t * 18);
  const coral = t > 1.2 ? -48 * (1 - Math.exp(-(t - 1.2) * 15)) : 0;
  return start - 8 + coral + 1.5 * Math.sin(t * 31);
});
export const STEP = 0.02;

/** The roller's current over time, with the coral line, and a strip of when the code says "coral". */
export function CurrentTrace({ says, label, note }: { says: boolean[]; label: string; note?: { at: number; text: string } }): JSX.Element {
  const X = (i: number) => 30 + i * 2.9;
  const Y = (a: number) => 30 - a * 1.4;
  const first = says.indexOf(true);
  return (
    <svg viewBox="0 0 330 190" role="img" aria-label={label} className={s.art}>
      <path d={`M${X(0)} ${Y(0)}H${X(100)}`} stroke={DIM} />
      <path d={`M${X(0)} ${Y(-LIMIT)}H${X(100)}`} stroke={GREEN} strokeDasharray="4 4" />
      <Text x={X(100)} y={Y(-LIMIT) - 4} text={`−${LIMIT} A`} end color={GREEN} />
      <path d={AMPS.map((a, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Math.min(140, Y(a)).toFixed(1)}`).join('')} fill="none" stroke="#3987e5" strokeWidth="2.5" />
      <Text x={4} y={Y(0) + 4} text="0 A" color={INK} />
      <Text x={X(60)} y={Y(0) - 8} text="coral arrives" middle color={INK} />
      <path d={`M${X(60)} ${Y(0)}V150`} stroke={DIM} strokeDasharray="3 3" />
      {note && <path d={`M${X(note.at / STEP)} ${Y(0)}V150`} stroke={ORANGE} strokeDasharray="3 3" />}
      {note && <Text x={X(note.at / STEP) + 4} y={Y(0) - 8} text={note.text} color={ORANGE} />}
      <rect x={X(0)} y="156" width={X(100) - X(0)} height="14" rx="3" fill="#2b2d31" />
      {says.map((on, i) => on && <rect key={i} x={X(i)} y="156" width="2.9" height="14" fill={i < 55 ? ORANGE : GREEN} />)}
      <Text x={4} y={186} text={first < 0 ? '“has coral?” never says yes' : `“has coral?” first says yes at ${(first * STEP).toFixed(2)} s`} bold color={first >= 0 && first < 55 ? ORANGE : '#fff'} />
    </svg>
  );
}
