import type { JSX } from 'react';
import { BLUE, DIM, INK } from '../../figure/art';

const rad = (d: number) => (d * Math.PI) / 180;

/** Poot's manipulator arm seen from the front, on top of the elevator. 0° points straight up; positive swings to the robot's right. */
export function Swing({ x, y, angle, color = BLUE, ghost, long = 64, body = true }: { x: number; y: number; angle: number; color?: string; ghost?: number; long?: number; body?: boolean }): JSX.Element {
  const tip = (a: number) => `${(x + long * Math.sin(rad(a))).toFixed(1)} ${(y - long * Math.cos(rad(a))).toFixed(1)}`;
  return (
    <g strokeLinecap="round">
      {body && <rect x={x - 50} y={y + 6} width="100" height="40" rx="5" fill="#1d3552" stroke={DIM} strokeWidth="2" />}
      {ghost !== undefined && <path d={`M${x} ${y}L${tip(ghost)}`} stroke={INK} strokeWidth="3" strokeDasharray="5 5" />}
      <path d={`M${x} ${y}L${tip(angle)}`} stroke={color} strokeWidth="8" />
      <circle cx={x} cy={y} r="6" fill="#26282c" stroke={INK} strokeWidth="2" />
    </g>
  );
}
