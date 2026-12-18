import type { JSX } from 'react';
import { BLUE, DIM, INK } from '../../figure/art';

/** Redundancy's floor intake on its slide, from the side, facing right. `out` is in meters, 0 to 0.35. */
export function Slide({ x, y, out, color = BLUE, ghost }: { x: number; y: number; out: number; color?: string; ghost?: number }): JSX.Element {
  const k = 420; // drawing units per meter
  return (
    <g>
      <rect x={x - 150} y={y - 30} width="150" height="50" rx="5" fill="#1d3552" stroke={DIM} strokeWidth="2" />
      <path d={`M${x - 140} ${y}H${x + 0.36 * k}`} stroke={DIM} strokeWidth="3" />
      {ghost !== undefined && <rect x={x - 40 + ghost * k} y={y - 16} width="46" height="32" rx="5" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="4 3" />}
      <rect x={x - 40 + out * k} y={y - 16} width="46" height="32" rx="5" fill="#26282c" stroke={color} strokeWidth="2.5" />
      <circle cx={x - 40 + out * k + 46} cy={y + 2} r="10" fill="#34373d" stroke={color} strokeWidth="2" />
    </g>
  );
}
