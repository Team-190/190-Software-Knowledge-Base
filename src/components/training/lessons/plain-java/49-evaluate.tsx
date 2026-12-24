import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const RPNS = ['2 3 4 * +', '8 3 - 2 -', '2 +', '2 3'] as const;
type Rpn = (typeof RPNS)[number];
const OPS: Record<string, (a: number, b: number) => number> = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b };
const MONO = 'var(--ifm-font-family-monospace)';
type Step = { stack: number[]; said: string; error?: boolean };

function run(rpn: string): Step[] {
  const stack: number[] = [];
  const steps: Step[] = [];
  for (const t of rpn.split(' ')) {
    if (OPS[t]) {
      if (stack.length < 2) {
        steps.push({ stack: [...stack], said: `${t} needs a number on each side`, error: true });
        return steps;
      }
      const b = stack.pop()!;
      const a = stack.pop()!;
      stack.push(OPS[t](a, b));
      steps.push({ stack: [...stack], said: `${t}: take off ${b} (b), then ${a} (a), put on ${a} ${t} ${b} = ${OPS[t](a, b)}` });
    } else {
      stack.push(Number(t));
      steps.push({ stack: [...stack], said: `${t}: on the stack` });
    }
  }
  steps.push(stack.length === 1 ? { stack, said: `one number left: the answer is ${stack[0]}` } : { stack, said: "that isn't a whole calculation", error: true });
  return steps;
}

/** Reverse Polish order needs only a stack: numbers on, operators take two off and put one on. */
export function StackEval(): JSX.Element {
  const [rpn, setRpn] = useState<Rpn>('8 3 - 2 -');
  const [at, setAt] = useState(0);
  const steps = run(rpn);
  const st = steps[at];
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Rpn> label="Tokens" options={RPNS.map((r) => [r, r])} value={rpn} set={(r) => (setRpn(r), setAt(0))} code />
        <button type="button" className="button button--primary button--sm" onClick={() => setAt(at + 1)} disabled={at >= steps.length - 1}>
          Next
        </button>
      </div>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The stack of numbers, drawn as a column with its top at the top, after each token. A number goes on top. An operator takes the top two off, the first one off being the right-hand number, and puts their answer back. Too few numbers for an operator, or more than one left at the end, is a mistake.">
        <path d="M20 30V160H90V30" fill="none" stroke={DIM} />
        {st.stack.map((v, k) => (
          <g key={k}>
            <rect x={26} y={130 - k * 32} width={58} height={26} rx="4" fill="#26282c" stroke={k === st.stack.length - 1 ? BLUE : DIM} strokeWidth="2" />
            <text x={55} y={148 - k * 32} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
              {v}
            </text>
          </g>
        ))}
        <Text x={55} y={20} text="stack" middle color={DIM} />
        <foreignObject x={104} y={40} width={220} height={90}>
          <div style={{ color: st.error ? ORANGE : at === steps.length - 1 ? GREEN : INK, fontSize: 12.5, lineHeight: 1.4, fontWeight: 600 }}>{st.said}</div>
        </foreignObject>
      </svg>
      <Say>{st.error ? 'A CalcException with that message: the person typed half a calculation.' : 'The first number off the stack is the right-hand one. For - and /, the order matters.'}</Say>
    </Frame>
  );
}
