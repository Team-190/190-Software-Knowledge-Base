import type { JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE } from '../../figure/art';

const rad = (d: number) => (d * Math.PI) / 180;
/** DoomSpiral's climber: an arm with two equal sides rotating around a center pivot. */
export function Arm({ x, y, angle, goal, color = BLUE, long = 44 }: { x: number; y: number; angle: number; goal?: number; color?: string; long?: number }): JSX.Element {
  const tip = (a: number) => [x + long * Math.cos(rad(a)), y - long * Math.sin(rad(a))];
  const a = tip(angle);
  const b = tip(angle + 180);
  return (
    <g strokeLinecap="round">
      {goal !== undefined && <path d={`M${tip(goal + 180).join(' ')}L${tip(goal).join(' ')}`} stroke={INK} strokeWidth="2" strokeDasharray="5 5" />}
      <path d={`M${b.join(' ')}L${a.join(' ')}`} stroke={color} strokeWidth="9" />
      <circle cx={a[0]} cy={a[1]} r="6.5" fill="#26282c" stroke={color} strokeWidth="3.5" />
      <circle cx={b[0]} cy={b[1]} r="6.5" fill="#26282c" stroke={color} strokeWidth="3.5" />
      <circle cx={x} cy={y} r="7" fill="#34373d" stroke={INK} strokeWidth="2" />
    </g>
  );
}
/** A robot from the side, with its back at `x` and the floor at `y`. */
export function Side({ x, y }: { x: number; y: number }): JSX.Element {
  return (
    <g>
      <rect x={x} y={y - 48} width="104" height="34" rx="5" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
      <circle cx={x + 22} cy={y - 10} r="10" fill="#34373d" stroke={INK} strokeWidth="2" />
      <circle cx={x + 82} cy={y - 10} r="10" fill="#34373d" stroke={INK} strokeWidth="2" />
    </g>
  );
}
export { DIM, GREEN, ORANGE };
