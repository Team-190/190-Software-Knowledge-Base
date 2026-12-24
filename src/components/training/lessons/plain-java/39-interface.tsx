import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const OPS = { '+': ['Plus', 1], '*': ['Times', 2], '^': ['Power', 3] } as const;
type Sym = keyof typeof OPS;
const MONO = 'var(--ifm-font-family-monospace)';

/** The parser only knows "an Operator": any class that keeps the promise fits. */
export function OperatorContract(): JSX.Element {
  const [sym, setSym] = useState<Sym>('*');
  const [cls, prec] = OPS[sym];
  return (
    <Frame>
      <Choice<Sym> label="The operator" options={(Object.keys(OPS) as Sym[]).map((o) => [o, o])} value={sym} set={setSym} code />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="The Operator interface in the middle, listing its three methods with no code. Below it, classes that implement it plug in. Above it, the parser asks an Operator for its precedence without knowing which class it is. The class behind it answers.">
        <rect x={6} y={6} width={318} height={30} rx="5" fill="#1e1e1e" stroke={DIM} />
        <text x={14} y={26} fill={INK} fontSize="11" fontFamily={MONO}>
          {`Operator op = ...;  op.precedence()  →  ${prec}`}
        </text>
        <Arrow from={[165, 38]} to={[165, 56]} color={DIM} width={1.5} />
        <rect x={56} y={58} width={218} height={74} rx="8" fill="#26282c" stroke={BLUE} strokeWidth="2" />
        <Text x={165} y={76} text="interface Operator" middle bold color={BLUE} />
        {['double apply(double a, double b);', 'String symbol();', 'int precedence();'].map((m, i) => (
          <text key={m} x={70} y={94 + i * 14} fill={INK} fontSize="10.5" fontFamily={MONO}>
            {m}
          </text>
        ))}
        {(Object.keys(OPS) as Sym[]).map((o, i) => {
          const on = o === sym;
          const x = 14 + i * 106;
          return (
            <g key={o}>
              <path d={`M${x + 46} 156V134`} stroke={on ? GREEN : DIM} strokeWidth={on ? 2.5 : 1} />
              <rect x={x} y={156} width={92} height={32} rx="6" fill={on ? '#16352a' : '#26282c'} stroke={on ? GREEN : DIM} strokeWidth="2" />
              <text x={x + 46} y={176} textAnchor="middle" fill={on ? INK : DIM} fontSize="11" fontFamily={MONO}>
                {OPS[o][0]}
              </text>
            </g>
          );
        })}
      </svg>
      <Say>{`op is really a ${cls}, so ${cls}’s precedence() answers ${prec}. The parser’s code is the same for every operator.`}</Say>
    </Frame>
  );
}
