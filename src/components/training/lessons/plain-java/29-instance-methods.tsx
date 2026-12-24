import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';
const fmt = (x: number, places: number) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 10 ** places) / 10 ** places));
const CALCS: [string, number][] = [
  ['1 / 3', 1 / 3],
  ['2 + 3', 5],
  ['22 / 7', 22 / 7],
];

/** The same methods, on two objects with different fields, give different answers. */
export function InstanceState(): JSX.Element {
  const [n, setN] = useState(0);
  const [line, ans] = CALCS[n % CALCS.length];
  const calc = (x: number, name: string, places: number) => (
    <g>
      <Text x={x + 76} y={16} text={name} middle color={BLUE} bold />
      <rect x={x} y={24} width={152} height={96} rx="8" fill="#26282c" stroke={BLUE} strokeWidth="2" />
      <text x={x + 10} y={46} fill={DIM} fontSize="11" fontFamily={MONO}>
        {`places = ${places}`}
      </text>
      <text x={x + 10} y={68} fill={DIM} fontSize="11" fontFamily={MONO}>
        ans = <tspan fill={INK}>{fmt(ans, 8)}</tspan>
      </text>
      <text x={x + 10} y={104} fill={GREEN} fontSize="13" fontWeight="700" fontFamily={MONO}>
        {`format(ans) "${fmt(ans, places)}"`}
      </text>
    </g>
  );
  return (
    <Frame>
      <div className={s.controls}>
        <button type="button" className="button button--primary button--sm" onClick={() => setN(n + 1)}>
          record the next answer
        </button>
      </div>
      <svg viewBox="0 0 330 130" className={s.art} role="img" aria-label="Two calculators side by side, one with 2 places and one with 4. Both record the same answer into their own ans field. format, the same method on each, shows it rounded to that calculator's own places.">
        {calc(6, 'new Calculator(2)', 2)}
        {calc(172, 'new Calculator(4)', 4)}
      </svg>
      <Say>{`Both recorded ${line} into their own ans. format is one method, but it reads each object’s own places, so the two show it differently.`}</Say>
    </Frame>
  );
}
