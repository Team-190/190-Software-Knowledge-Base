import type { JSX } from 'react';
import { BLUE, DIM, INK, Spin, type Turning } from '../../figure/art';

/** Turnover's link lengths, in inches, and how far its frame tilts. DoomSpiral's are within half an inch. */
export const LINKS = { crank: 6.5, coupler: 8.945, follower: 7.5, ground: 6.824 };
const TILT = -30.84;
/** The crank's angle when the intake is stowed and when it's out, as the code measures it. */
export const IN = 31;
export const DOWN = 169;

export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export type XY = [number, number];
export type Joints = { a: XY; b: XY; c: XY; d: XY; /** Where the coupler would end if you took the formula's other answer. */ other: XY; angles: { crank: number; coupler: number; follower: number; ground: number } };

/** Where the four joints are, in inches from the motor's, for one crank angle. */
export function joints(position: number): Joints {
  const { crank: a, coupler: b, follower: c, ground: d } = LINKS;
  const crank = 180 - position;
  const B: XY = [a * Math.cos(rad(crank)), a * Math.sin(rad(crank))];
  const D: XY = [d * Math.cos(rad(TILT)), d * Math.sin(rad(TILT))];
  const gap = Math.hypot(D[0] - B[0], D[1] - B[1]);
  const way = Math.atan2(D[1] - B[1], D[0] - B[0]);
  const open = Math.acos(Math.max(-1, Math.min(1, (b * b + gap * gap - c * c) / (2 * b * gap))));
  const end = (by: number): XY => [B[0] + b * Math.cos(way + by), B[1] + b * Math.sin(way + by)];
  const C = end(open);
  return { a: [0, 0], b: B, c: C, d: D, other: end(-open), angles: { crank, coupler: deg(way + open), follower: deg(Math.atan2(D[1] - C[1], D[0] - C[0])), ground: 180 + TILT } };
}

const SIZE = 8.4;
/** Inches to drawing units. The motor's joint is at (118, 100). */
export const at = ([x, z]: XY): XY => [118 + x * SIZE, 100 - z * SIZE];
export const link = (from: XY, to: XY) => `M${at(from).map((v) => v.toFixed(1)).join(' ')}L${at(to).map((v) => v.toFixed(1)).join(' ')}`;

/** Where the roller is in the drawing. It's bolted to the coupler, out past the follower's joint. */
export function rollerAt(position: number): XY {
  const j = joints(position);
  const along = rad(j.angles.coupler - 8);
  return at([j.b[0] + 12.4 * Math.cos(along), j.b[1] + 12.4 * Math.sin(along)]);
}

/** The whole linkage, with the roller it carries. 330 wide; the floor is at y = 182. */
export function Linkage({ position, rollers = 'off', spin = 0, faint }: { position: number; rollers?: Turning; spin?: number; faint?: boolean }): JSX.Element {
  const j = joints(position);
  const [x, y] = rollerAt(position);
  const on = rollers !== 'off';
  return (
    <g fill="none" strokeLinecap="round" opacity={faint ? 0.35 : 1}>
      <path d="M0 182H330" stroke={DIM} strokeWidth="1.5" />
      <path d={link(j.a, j.d)} stroke={DIM} strokeWidth="9" opacity="0.6" />
      <path d={link(j.c, j.d)} stroke={INK} strokeWidth="5" />
      <path d={`${link(j.b, j.c)}L${x} ${y}`} stroke="#8fbcf2" strokeWidth="5" strokeLinejoin="round" />
      <path d={link(j.a, j.b)} stroke={BLUE} strokeWidth="6" />
      {[j.a, j.b, j.c, j.d].map((p, i) => (
        <circle key={i} cx={at(p)[0]} cy={at(p)[1]} r={i ? 4 : 7} fill={i ? '#26282c' : BLUE} stroke="#fff" strokeWidth="2" />
      ))}
      <g transform={`translate(${x} ${y}) rotate(${spin})`}>
        <circle r="14" fill="#26282c" stroke={on ? BLUE : INK} strokeWidth="3" />
        <path d="M-9 0H9M0 -9V9" stroke={on ? BLUE : INK} strokeWidth="1.5" />
      </g>
      {on && <Spin x={x} y={y} r={21} back={rollers === 'out'} color={BLUE} />}
    </g>
  );
}
