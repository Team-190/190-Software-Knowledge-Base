import type { JSX } from 'react';
import { BLUE, DIM, FUEL, INK } from '../../figure/art';

/** Horse's measured shots, as given in lesson 28: meters to the hub, hood degrees, flywheel rad/s. */
export const SHOTS: [number, number, number][] = [
  [1.09, 0.17, 140],
  [1.348, 4, 140],
  [1.661, 8, 145],
  [2, 10, 160],
  [2.49, 14, 165],
  [3, 18, 165],
  [3.5, 22, 165],
  [4, 21.3, 185],
  [4.5, 21.3, 190],
];
/** What an interpolating map does: the rows around `far`, how far between them it is, and what it answers. Past either end it uses the end row. */
export function lookup(far: number): { row: number; part: number; hood: number; speed: number } {
  const last = SHOTS.length - 1;
  if (far <= SHOTS[0][0]) return { row: 0, part: 0, hood: SHOTS[0][1], speed: SHOTS[0][2] };
  if (far >= SHOTS[last][0]) return { row: last, part: 0, hood: SHOTS[last][1], speed: SHOTS[last][2] };
  const row = SHOTS.findIndex(([d], i) => far >= d && far < SHOTS[i + 1][0]);
  const [a, b] = [SHOTS[row], SHOTS[row + 1]];
  const part = (far - a[0]) / (b[0] - a[0]);
  return { row, part, hood: a[1] + part * (b[1] - a[1]), speed: a[2] + part * (b[2] - a[2]) };
}

/** Which way fuel leaves, in degrees above flat. A bigger hood angle shoots flatter. */
export const launchAngle = (hood: number) => 80 - hood;

const R = 34;
const RIDE = R + 10;
const rad = (d: number) => (d * Math.PI) / 180;
const on = (r: number, d: number): [number, number] => [r * Math.cos(rad(d)), -r * Math.sin(rad(d))];
const arc = (r: number, from: number, to: number) => `M${on(r, from).join(' ')}A${r} ${r} 0 0 1 ${on(r, to).join(' ')}`;
/** How long fuel touches the wheel, in seconds. */
export const CONTACT = 0.08;

/** Where a piece of fuel is, `since` seconds after it touched the wheel: up the chute, around, and away. */
function fuelAt(since: number, hood: number): [number, number] | undefined {
  const end = launchAngle(hood) + 90;
  if (since < -0.3 || since > 0.6) return undefined;
  if (since < 0) return [-RIDE, -since * 190];
  if (since < CONTACT) return on(RIDE, 180 - (since / CONTACT) * (180 - end));
  const [x, y] = on(RIDE, end);
  const gone = (since - CONTACT) * 330;
  return [x + gone * Math.cos(rad(end - 90)), y - gone * Math.sin(rad(end - 90))];
}

/**
 * Horse's shooter from the side, around (0, 0): fuel comes up on the left, goes around the wheel under the
 * hood, and leaves where the hood ends.
 */
export function Launcher({ hood, turn = 0, fuel = [], plan, aim, lit }: { hood: number; /** Wheel angle in degrees. */ turn?: number; /** Seconds since each piece touched the wheel. */ fuel?: number[]; /** Where the hood should be, drawn dashed. */ plan?: number; /** Shows which way fuel would go. */ aim?: boolean; lit?: boolean }): JSX.Element {
  const end = launchAngle(hood) + 90;
  const exit = (h: number, from: number, to: number) => {
    const e = launchAngle(h) + 90;
    const [x, y] = on(RIDE, e);
    const [c, d] = [Math.cos(rad(e - 90)), Math.sin(rad(e - 90))];
    return `M${x + c * from} ${y - d * from}L${x + c * to} ${y - d * to}`;
  };
  return (
    <g fill="none" strokeLinecap="round">
      <path d={`M${-RIDE - 13} 66V0`} stroke={DIM} strokeWidth="3" />
      <path d={`M${-R + 1} 66V24`} stroke={DIM} strokeWidth="3" />
      {aim && <path d={exit(hood, 14, 74)} stroke={FUEL} strokeWidth="2.5" strokeDasharray="1 7" />}
      {plan !== undefined && <path d={exit(plan, 14, 74)} stroke={INK} strokeWidth="2" strokeDasharray="5 5" />}
      <g transform={`rotate(${turn % 360})`}>
        <circle r={R} fill="#34373d" stroke={lit ? BLUE : INK} strokeWidth="3" />
        {[0, 72, 144, 216, 288].map((a) => (
          <path key={a} transform={`rotate(${a})`} d={`M0 0L-6 ${-R + 3}H6Z`} fill={a ? '#6d7178' : BLUE} />
        ))}
        <circle r="4.5" fill={INK} />
      </g>
      {fuel.map((since, i) => {
        const p = fuelAt(since, hood);
        return p && <circle key={i} cx={p[0]} cy={p[1]} r="9" fill={FUEL} />;
      })}
      {/* The hood slides around the wheel, so more of it covers the top as its angle grows. */}
      <path d={arc(RIDE + 13, 196, end)} stroke="#8fbcf2" strokeWidth="6" />
    </g>
  );
}
