import type { JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';

/** A 2025 elevator from the side: a fixed frame, and a carriage that rides up it. Heights in drawing units. */
export function Lift({ x, floor, top, at, color = BLUE, ghost, label }: { x: number; floor: number; top: number; /** The carriage's height above the floor, in drawing units. */ at: number; color?: string; ghost?: number; label?: string }): JSX.Element {
  return (
    <g>
      <path d={`M${x - 26} ${floor}V${floor - top}M${x + 26} ${floor}V${floor - top}`} stroke={DIM} strokeWidth="5" strokeLinecap="round" />
      <path d={`M${x - 46} ${floor}H${x + 46}`} stroke="#6d7178" strokeWidth="3" />
      {ghost !== undefined && <rect x={x - 22} y={floor - ghost - 26} width="44" height="22" rx="3" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="4 3" />}
      <rect x={x - 22} y={floor - at - 26} width="44" height="22" rx="3" fill="#1d3552" stroke={color} strokeWidth="2.5" />
      {label && <Text x={x + 32} y={floor - at - 11} text={label} bold color="#fff" />}
    </g>
  );
}
