import type { JSX } from 'react';
import { INK, ORANGE, Text } from '../../figure/art';

/** A winch spool from the side, with its rope going up, and how far it has turned. */
export function Spool({ x, y, radians, volts }: { x: number; y: number; radians: number; volts: number }): JSX.Element {
  return (
    <g>
      <circle cx={x} cy={y} r="26" fill="#34373d" stroke={INK} strokeWidth="2" />
      <path d={`M${x} ${y}L${x} ${y - 26}`} stroke={ORANGE} strokeWidth="4" strokeLinecap="round" transform={`rotate(${((radians * 180) / Math.PI).toFixed(1)} ${x} ${y})`} />
      <path d={`M${x + 26} ${y}V${y - 80}`} stroke={INK} strokeWidth="2" />
      <Text x={x} y={y + 46} text={`${radians.toFixed(0)} rad`} middle bold color="#fff" />
      <Text x={x} y={y + 62} text={`${volts} V`} middle color={volts ? ORANGE : INK} />
    </g>
  );
}
