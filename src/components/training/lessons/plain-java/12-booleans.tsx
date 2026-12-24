import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const CASES = ['1 / 2.0', '0.0 / 0', '1 / 0.0', '-1 / 0.0', 'NaN + 1'] as const;
type Case = (typeof CASES)[number];
const VALUE: Record<Case, number> = { '1 / 2.0': 0.5, '0.0 / 0': NaN, '1 / 0.0': Infinity, '-1 / 0.0': -Infinity, 'NaN + 1': NaN };
const MONO = 'var(--ifm-font-family-monospace)';
const show = (x: number) => (Number.isNaN(x) ? 'NaN' : x === Infinity ? 'Infinity' : x === -Infinity ? '-Infinity' : String(x));

/** NaN and infinity are doubles, not errors. Two questions tell them apart from real answers. */
export function RealOrNot(): JSX.Element {
  const [c, setC] = useState<Case>('0.0 / 0');
  const x = VALUE[c];
  const nan = Number.isNaN(x);
  const inf = !nan && !Number.isFinite(x);
  const row = (y: number, code: string, v: boolean) => (
    <g>
      <text x={14} y={y} fill={INK} fontSize="12" fontFamily={MONO}>
        {code}
      </text>
      <text x={316} y={y} textAnchor="end" fill={v ? GREEN : ORANGE} fontSize="12" fontWeight="700" fontFamily={MONO}>
        {String(v)}
      </text>
    </g>
  );
  return (
    <Frame>
      <Choice<Case> label="Calculation" options={CASES.map((k) => [k, k])} value={c} set={setC} code />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The chosen calculation and the double it gives. Below, three questions with their true or false answers: is it NaN, is it infinite, and the one you write, is it a real answer: not NaN and not infinite.">
        <text x={165} y={32} textAnchor="middle" fill={INK} fontSize="16" fontFamily={MONO}>
          {`x = ${c}  →  ${show(x)}`}
        </text>
        <rect x={6} y={50} width={318} height={110} rx="6" fill="#1e1e1e" stroke={DIM} />
        {row(76, 'Double.isNaN(x)', nan)}
        {row(102, 'Double.isInfinite(x)', inf)}
        <path d="M14 116H316" stroke={DIM} />
        {row(142, '!isNaN && !isInfinite', !nan && !inf)}
        <Text x={14} y={156} text="(what isValid gives back)" color={DIM} />
      </svg>
      <Say>{nan ? 'NaN means “not a number”. It spreads: anything worked out with a NaN is NaN too.' : inf ? 'Dividing a double by zero gives infinity, not an error. It isn’t a real answer either.' : 'A real answer: both questions say false, so isValid says true.'}</Say>
    </Frame>
  );
}
