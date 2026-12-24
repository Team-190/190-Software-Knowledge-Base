import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const ROWS: [string, string][] = [
  ['+', 'Plus'],
  ['-', 'Minus'],
  ['*', 'Times'],
  ['/', 'Divide'],
  ['%', 'Remainder'],
  ['^', 'Power'],
];
const ASK = ['*', '^', '?'] as const;
type Ask = (typeof ASK)[number];
const MONO = 'var(--ifm-font-family-monospace)';

/** One map from symbol to operator object, filled once when the class loads. */
export function SymbolMap(): JSX.Element {
  const [ask, setAsk] = useState<Ask>('*');
  const hit = ROWS.findIndex(([k]) => k === ask);
  return (
    <Frame>
      <Choice<Ask> label="find" options={ASK.map((a) => [a, `find("${a}")`])} value={ask} set={setAsk} code />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A table with a symbol in each row on the left and the operator object it maps to on the right. find looks a symbol up and gives back its object, or null when there's no row for it. A note says the static block that fills the table runs once, the first time Operators is used.">
        <Text x={8} y={16} text="static block: ran once" color={DIM} />
        {ROWS.map(([k, v], i) => (
          <g key={k}>
            <rect x={40} y={26 + i * 26} width={40} height={22} rx="3" fill="#26282c" stroke={i === hit ? GREEN : DIM} />
            <text x={60} y={42 + i * 26} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
              {`"${k}"`}
            </text>
            <path d={`M82 ${37 + i * 26}H120`} stroke={i === hit ? GREEN : DIM} />
            <rect x={122} y={26 + i * 26} width={100} height={22} rx="11" fill={i === hit ? '#16352a' : '#26282c'} stroke={i === hit ? GREEN : BLUE} />
            <text x={172} y={42 + i * 26} textAnchor="middle" fill={INK} fontSize="11" fontFamily={MONO}>
              {`new ${v}()`}
            </text>
          </g>
        ))}
        <Arrow from={[300, 20]} to={[hit >= 0 ? 228 : 300, hit >= 0 ? 37 + hit * 26 : 186]} color={hit >= 0 ? GREEN : ORANGE} width={2} />
        {hit < 0 && <Text x={318} y={196} text="null" end color={ORANGE} bold />}
      </svg>
      <Say>{hit >= 0 ? `The key is the operator’s own symbol(), so "${ask}" can only be typed in one place.` : 'No row for "?": find gives back null, and isOperator says false.'}</Say>
    </Frame>
  );
}
