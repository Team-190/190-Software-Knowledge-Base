import type { JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../figure/art';

export type Part = { name: string; does: string; /** Colors the row: what's happening, what's good, what's wrong. */ is?: 'on' | 'good' | 'bad' | 'off' };
const COLOR = { on: BLUE, good: GREEN, bad: ORANGE, off: DIM };
/** Rows that say what each part of the robot is doing right now. 330 wide, 36 tall each. */
export function Parts({ rows, y = 0 }: { rows: Part[]; y?: number }): JSX.Element {
  return (
    <g>
      {rows.map(({ name, does, is = 'off' }, i) => (
        <g key={name} transform={`translate(0 ${y + i * 36})`}>
          <rect x="4" y="2" width="322" height="30" rx="6" fill={is === 'off' ? '#26282c' : COLOR[is]} fillOpacity={is === 'off' ? 1 : 0.22} stroke={COLOR[is]} strokeWidth="1.5" />
          <circle cx="20" cy="17" r="5" fill={COLOR[is]} />
          <Text x={34} y={21.5} text={name} bold color="#fff" />
          <Text x={316} y={21.5} text={does} end color={is === 'bad' ? '#ffb59a' : INK} />
        </g>
      ))}
    </g>
  );
}
