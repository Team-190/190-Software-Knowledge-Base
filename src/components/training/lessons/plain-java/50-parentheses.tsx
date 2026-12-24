import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const EXPRS = ['(2+3)*4', '2*(3+(4-1))', '(2+3', '2+3)'] as const;
type Expr = (typeof EXPRS)[number];
const MONO = 'var(--ifm-font-family-monospace)';

/** Each ( waits on the stack; each ) needs one to find. */
export function ParenMatch(): JSX.Element {
  const [expr, setExpr] = useState<Expr>('2*(3+(4-1))');
  const opens: number[] = [];
  const pairs: [number, number][] = [];
  let error: { at: number; why: string } | undefined;
  [...expr].forEach((c, i) => {
    if (error) return;
    if (c === '(') opens.push(i);
    if (c === ')') {
      if (!opens.length) error = { at: i, why: 'a ) has no ( before it' };
      else pairs.push([opens.pop()!, i]);
    }
  });
  if (!error && opens.length) error = { at: opens[0], why: 'a ( is never closed' };
  const depth = (i: number) => pairs.filter(([a, b]) => a < i && i < b).length;
  return (
    <Frame>
      <Choice<Expr> label="Calculation" options={EXPRS.map((e) => [e, e])} value={expr} set={setExpr} code />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The calculation with an arch drawn between each matching pair of parentheses. Arches inside arches are nested ones, and the inside is worked out first. A parenthesis with no partner is marked, with the message the parser gives.">
        {pairs.map(([a, b], k) => {
          const x1 = 20 + a * 26;
          const x2 = 20 + b * 26;
          const h = 22 + (pairs.filter(([c, d]) => c < a && d > b).length ? 0 : 16);
          return <path key={k} d={`M${x1} 64C${x1} ${64 - h} ${x2} ${64 - h} ${x2} 64`} fill="none" stroke={GREEN} strokeWidth="2" />;
        })}
        {[...expr].map((c, i) => (
          <g key={i}>
            <rect x={8 + i * 26} y={66} width={24} height={30} rx="3" fill={depth(i) ? `rgba(57,135,229,${0.15 * depth(i)})` : '#26282c'} stroke={error?.at === i ? ORANGE : c === '(' || c === ')' ? GREEN : DIM} strokeWidth={error?.at === i ? 2.5 : 1} />
            <text x={20 + i * 26} y={86} textAnchor="middle" fill={INK} fontSize="14" fontFamily={MONO}>
              {c}
            </text>
          </g>
        ))}
        <Text x={8} y={130} text={error ? `CalcException: ${error.why}` : `${pairs.length} matched pair${pairs.length === 1 ? '' : 's'}`} color={error ? ORANGE : GREEN} bold />
        {!error && <Text x={8} y={146} text="darker blue: deeper inside, worked out sooner" color={BLUE} />}
      </svg>
      <Say>{error ? (error.why.startsWith('a )') ? 'The ) looks down the stack for its ( and finds nothing.' : 'At the end, a ( is still waiting on the stack.') : 'A ) always closes the nearest ( still open: that’s exactly what a stack gives you.'}</Say>
    </Frame>
  );
}
