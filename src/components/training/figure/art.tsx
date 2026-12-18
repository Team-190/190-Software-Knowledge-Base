import type { JSX, ReactNode } from 'react';
import { FIELD } from '../model/field';
import s from './figure.module.css';

/**
 * The small drawing parts lesson visuals share: colors, arrows, labels and a robot from above. Each
 * visual is its own drawing; these are only so they look alike. Draw at about the smallest width it's
 * shown at, so labels never shrink below reading size.
 */
export const INK = '#d6d6d6';
export const DIM = '#7c7f86';
export const BLUE = '#3987e5';
export const ORANGE = '#e0703f';
export const GREEN = '#2fa873';
export const FUEL = '#d9a514';

const rad = (d: number) => (d * Math.PI) / 180;

/** An arrow with a head that stays the same size however long it is. */
export function Arrow({ from, to, color = INK, width = 2.5, dashed }: { from: [number, number]; to: [number, number]; color?: string; width?: number; dashed?: boolean }): JSX.Element {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const h = 5 + width * 1.6;
  const tip = (by: number) => `${(to[0] - h * Math.cos(a + by)).toFixed(1)} ${(to[1] - h * Math.sin(a + by)).toFixed(1)}`;
  return (
    <g stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}`} strokeDasharray={dashed ? '5 5' : undefined} />
      <path d={`M${tip(0.5)}L${to[0]} ${to[1]}L${tip(-0.5)}`} />
    </g>
  );
}

/** A curved arrow around a wheel: which way it turns. */
export function Spin({ x, y, r, back, color }: { x: number; y: number; r: number; back?: boolean; color: string }): JSX.Element {
  const at = (d: number): [number, number] => [x + r * Math.cos(rad(d)), y + r * Math.sin(rad(d))];
  const [a, b] = back ? [at(-30), at(-150)] : [at(-150), at(-30)];
  const near = back ? at(-138) : at(-42);
  return (
    <g>
      <path d={`M${a.join(' ')}A${r} ${r} 0 0 ${back ? 0 : 1} ${near.join(' ')}`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <Arrow from={near} to={b} color={color} width={2} />
    </g>
  );
}

/** Which way a roller turns: pulling fuel in, pushing it out, or stopped. */
export type Turning = 'in' | 'out' | 'off';

export function Text({ x, y, text, middle, end, color = INK, bold }: { x: number; y: number; text: ReactNode; middle?: boolean; end?: boolean; color?: string; bold?: boolean }): JSX.Element {
  return (
    <text x={x} y={y} fill={color} fontSize="12" fontWeight={bold ? 700 : 500} textAnchor={middle ? 'middle' : end ? 'end' : 'start'} className={s.halo}>
      {text}
    </text>
  );
}

/** A robot from above. Its nose is the pointed side. */
export function RobotTop({ x, y, heading, ghost, size = 15 }: { x: number; y: number; heading: number; ghost?: boolean; size?: number }): JSX.Element {
  const color = ghost ? ORANGE : BLUE;
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(-heading).toFixed(2)})`} stroke={color} strokeWidth="2.5" strokeLinejoin="round" fill={ghost ? 'none' : '#1d3552'}>
      <path d={`M${-size} ${-size}H${size * 0.7}L${size * 1.35} 0L${size * 0.7} ${size}H${-size}Z`} strokeDasharray={ghost ? '4 3' : undefined} />
    </g>
  );
}

const W = 360;
const H = 176;
const PAD = 4;
const SCALE = (W - 2 * PAD) / FIELD.x;
/** Field meters to drawing units: x away from the blue wall, y up the page. */
export const px = (x: number): number => PAD + x * SCALE;
export const py = (y: number): number => H - 2 - y * SCALE;

export function FieldBack({ children, className }: { children?: ReactNode; className?: string }): JSX.Element {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className={className}>
      <rect x={px(0)} y={py(FIELD.y)} width={FIELD.x * SCALE} height={FIELD.y * SCALE} fill="#2a2c30" stroke="#ffffff30" />
      <path d={`M${px(FIELD.x / 2)} ${py(0)}V${py(FIELD.y)}`} stroke="#ffffff28" />
      <rect x={px(0) - 3} y={py(FIELD.y)} width="5" height={FIELD.y * SCALE} fill={BLUE} />
      <rect x={px(FIELD.x) - 2} y={py(FIELD.y)} width="5" height={FIELD.y * SCALE} fill="#e34948" />
      {children}
    </svg>
  );
}
