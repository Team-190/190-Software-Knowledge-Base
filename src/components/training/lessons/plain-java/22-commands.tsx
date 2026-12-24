import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const LINES = ['help', 'table 7', 'gcd 12', 'gcd 12 18', '2 + 3'] as const;
type Line = (typeof LINES)[number];
const MONO = 'var(--ifm-font-family-monospace)';
const CHECKS: { ask: string; is: (l: string) => boolean; does: (l: string) => string }[] = [
  { ask: 'help', is: (l) => l === 'help', does: () => 'prints the help' },
  { ask: 'demo', is: (l) => l === 'demo', does: () => 'runs the demos' },
  { ask: 'starts with "table "', is: (l) => l.startsWith('table '), does: (l) => `prints the ${l.slice(6)} times table` },
  { ask: 'starts with "gcd "', is: (l) => l.startsWith('gcd '), does: (l) => (l.split(' ').length === 3 ? 'prints 6' : 'says: write it like: gcd 12 18') },
];

/** respond tries each command in turn; the first that matches does its thing and returns. */
export function CommandRouter(): JSX.Element {
  const [line, setLine] = useState<Line>('table 7');
  const hit = CHECKS.findIndex((c) => c.is(line));
  return (
    <Frame>
      <Choice<Line> label="Typed" options={LINES.map((l) => [l, l])} value={line} set={setLine} code />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="The checks in respond, top to bottom: help, demo, table, gcd. The line goes down until one matches; that one does its thing and returns, so nothing below it runs. A line that matches none falls through to the bottom, where it's worked out as a calculation.">
        {CHECKS.map((c, i) => {
          const y = 12 + i * 38;
          const reached = hit < 0 || i <= hit;
          const on = i === hit;
          return (
            <g key={c.ask} opacity={reached ? 1 : 0.3}>
              <rect x={6} y={y} width={150} height={28} rx="5" fill="#26282c" stroke={on ? GREEN : BLUE} strokeWidth="2" />
              <text x={14} y={y + 18} fill={INK} fontSize="11" fontFamily={MONO}>
                {c.ask}?
              </text>
              <Text x={164} y={y + 18} text={on ? `yes: ${c.does(line)}, return` : reached ? 'no' : ''} color={on ? GREEN : DIM} bold={on} />
            </g>
          );
        })}
        <g opacity={hit < 0 ? 1 : 0.3}>
          <rect x={6} y={164} width={150} height={28} rx="5" fill="#26282c" stroke={hit < 0 ? GREEN : DIM} strokeWidth="2" />
          <text x={14} y={182} fill={INK} fontSize="11" fontFamily={MONO}>
            a calculation
          </text>
          {hit < 0 && <Text x={164} y={182} text="prints 5" color={GREEN} bold />}
        </g>
        {hit >= 0 && <Text x={164} y={182} text="never reached" color={ORANGE} />}
      </svg>
      <Say>{hit < 0 ? 'Not a command, so it falls through every check to the calculation at the bottom.' : 'The return matters: without it, the line would carry on down and be worked out as a calculation too.'}</Say>
    </Frame>
  );
}
