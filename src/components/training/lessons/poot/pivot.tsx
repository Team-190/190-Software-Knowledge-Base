import type { JSX } from 'react';
import { BLUE, DIM, INK } from '../../figure/art';

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * Poot's floor intake from the side, facing right. Its angle is the code's: 40° tucked up over the robot, about 172°
 * reaching down to the floor in front.
 */
export function Pivot({ x, y, angle, color = BLUE, ghost, long = 70 }: { x: number; y: number; angle: number; color?: string; ghost?: number; long?: number }): JSX.Element {
  // 0° points straight up; bigger angles swing forward and down.
  const tip = (a: number) => [x + long * Math.sin(rad(a)), y - long * Math.cos(rad(a))] as const;
  const [tx, ty] = tip(angle);
  return (
    <g strokeLinecap="round">
      <rect x={x - 120} y={y - 10} width="126" height="44" rx="5" fill="#1d3552" stroke={DIM} strokeWidth="2" />
      {ghost !== undefined && <path d={`M${x} ${y}L${tip(ghost).join(' ')}`} stroke={INK} strokeWidth="3" strokeDasharray="5 5" />}
      <path d={`M${x} ${y}L${tx} ${ty}`} stroke={color} strokeWidth="9" />
      <circle cx={tx} cy={ty} r="9" fill="#26282c" stroke={color} strokeWidth="3" />
      <circle cx={x} cy={y} r="6" fill="#26282c" stroke={INK} strokeWidth="2" />
    </g>
  );
}
