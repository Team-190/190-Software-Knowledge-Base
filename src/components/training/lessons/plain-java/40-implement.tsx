import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Has = 'all' | 'missing';
const MONO = 'var(--ifm-font-family-monospace)';

/** implements is a promise: leave a method out and the class won't compile. */
export function OperatorFamily(): JSX.Element {
  const [has, setHas] = useState<Has>('all');
  const missing = has === 'missing';
  const lines = [
    'public class Minus implements Operator {',
    '  @Override',
    '  public double apply(double a, double b) { ... }',
    ...(missing ? [] : ['  @Override', '  public String symbol() { ... }']),
    '  @Override',
    '  public int precedence() { ... }',
    '}',
  ];
  return (
    <Frame>
      <Choice<Has> label="Minus has" options={[['all', 'All three methods'], ['missing', 'No symbol()']]} value={has} set={setHas} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The class Minus, which implements Operator, with its methods. With all three, it compiles. Without symbol, the class name gets a red squiggle, and the message says Minus doesn't override the abstract method symbol in Operator.">
        <rect x={4} y={4} width={322} height={lines.length * 17 + 14} rx="5" fill="#1e1e1e" stroke={DIM} />
        {lines.map((l, i) => (
          <text key={i} x={12} y={22 + i * 17} fill={l.includes('@Override') ? DIM : INK} fontSize="10.5" fontFamily={MONO} xmlSpace="preserve">
            {l}
          </text>
        ))}
        {missing && <path d="M96 25q3 3 6 0t6 0t6 0t6 0t6 0t6 0" stroke="#e05555" fill="none" strokeWidth="1.5" />}
        <text x={8} y={lines.length * 17 + 40} fill={missing ? ORANGE : GREEN} fontSize="10.5" fontWeight="700" fontFamily={MONO}>
          {missing ? 'Minus is not abstract and does not override' : 'Builds: Minus keeps the promise.'}
        </text>
        {missing && (
          <text x={8} y={lines.length * 17 + 56} fill={ORANGE} fontSize="10.5" fontWeight="700" fontFamily={MONO}>
            abstract method symbol() in Operator
          </text>
        )}
      </svg>
      <Say>{missing ? 'Java won’t build a class that breaks its promise, so nothing can ever ask a Minus for a symbol it doesn’t have.' : '@Override on each one makes Java check that it really is one of Operator’s methods, spelled right.'}</Say>
    </Frame>
  );
}
