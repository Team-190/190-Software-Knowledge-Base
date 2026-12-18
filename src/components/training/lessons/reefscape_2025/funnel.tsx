import type { JSX } from 'react';
import { BLUE, DIM, FUEL, INK } from '../../figure/art';

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * The funnel from above: one fixed wall, and the clap daddy, a wall on a pivot that swings in to squeeze coral to the
 * middle. Its angle is the code's: 0° folded flat for the climb, 60° open, 93° closed.
 */
export function FunnelTop({ x, y, angle, coral, color = BLUE, ghost }: { x: number; y: number; angle: number; coral?: boolean; color?: string; /** A dashed clap daddy at another angle. */ ghost?: number }): JSX.Element {
  const arm = (a: number) => `M${x} ${y}l${(-96 * Math.cos(rad(a))).toFixed(1)} ${(-96 * Math.sin(rad(a))).toFixed(1)}`;
  return (
    <g strokeLinecap="round">
      <path d={`M${x + 70} ${y}l-10 -96`} stroke={DIM} strokeWidth="7" />
      {ghost !== undefined && <path d={arm(ghost)} stroke={INK} strokeWidth="3" strokeDasharray="5 5" />}
      <path d={arm(angle)} stroke={color} strokeWidth="7" />
      <circle cx={x} cy={y} r="6" fill="#26282c" stroke={INK} strokeWidth="2" />
      {coral && <rect x={x + 18} y={y - 70} width="26" height="54" rx="10" fill="#f2f2f2" stroke={FUEL} strokeWidth="1.5" />}
    </g>
  );
}
