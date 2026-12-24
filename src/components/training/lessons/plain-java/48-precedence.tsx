import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const EXPRS = ['2 + 3 * 4', '2 * 3 + 4', '8 - 3 - 2', '2 ^ 3 ^ 2'] as const;
type Expr = (typeof EXPRS)[number];
const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
const MONO = 'var(--ifm-font-family-monospace)';
type Step = { token: string; out: string[]; stack: string[]; said: string };

function run(expr: string): Step[] {
  const out: string[] = [];
  const stack: string[] = [];
  const steps: Step[] = [];
  for (const t of expr.split(' ')) {
    let said = 'a number: straight out';
    if (PREC[t]) {
      const popped: string[] = [];
      while (stack.length) {
        const top = stack.at(-1)!;
        const first = PREC[top] > PREC[t] || (PREC[top] === PREC[t] && t !== '^');
        if (!first) break;
        popped.push(stack.pop()!);
        out.push(top);
      }
      stack.push(t);
      said = popped.length ? `${popped.join(' ')} goes before ${t}: out first, then push ${t}` : `nothing on the stack goes before ${t}: push it`;
    } else out.push(t);
    steps.push({ token: t, out: [...out], stack: [...stack], said });
  }
  const left = [...stack].reverse();
  steps.push({ token: 'end', out: [...out, ...left], stack: [], said: 'no more tokens: the stack empties out' });
  return steps;
}

/** The shunting yard: numbers go out, operators wait on a stack for their turn. */
export function ShuntingYard(): JSX.Element {
  const [expr, setExpr] = useState<Expr>('2 + 3 * 4');
  const [at, setAt] = useState(0);
  const steps = run(expr);
  const st = steps[at];
  const box = (x: number, y: number, t: string, color: string) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={30} height={26} rx="4" fill="#26282c" stroke={color} strokeWidth="2" />
      <text x={x + 15} y={y + 18} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
        {t}
      </text>
    </g>
  );
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Expr> label="Calculation" options={EXPRS.map((e) => [e, e])} value={expr} set={(e) => (setExpr(e), setAt(0))} code />
        <button type="button" className="button button--primary button--sm" onClick={() => setAt(at + 1)} disabled={at >= steps.length - 1}>
          Next token
        </button>
      </div>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The tokens across the top, with the current one lit. Below, the operator stack on the left, with its top at the top, and the output on the right. Numbers go straight to the output. An operator first sends out the operators on the stack that go before it, then waits on the stack itself. At the end the stack empties into the output.">
        {expr.split(' ').map((t, k) => box(6 + k * 36, 6, t, k === at ? BLUE : k < at ? DIM : '#444'))}
        <Text x={8} y={58} text="stack" color={DIM} />
        <path d="M6 66V180H48V66" fill="none" stroke={DIM} />
        {st.stack.map((t, k) => box(12, 150 - k * 30, t, ORANGE))}
        <Text x={70} y={58} text="output" color={DIM} />
        {st.out.map((t, k) => box(70 + k * 36, 66, t, GREEN))}
        <text x={70} y={130} fill={INK} fontSize="11" fontFamily={MONO}>
          {st.token === 'end' ? 'end' : `token: ${st.token}`}
        </text>
        <foreignObject x={70} y={136} width={254} height={50}>
          <div style={{ color: DIM, fontSize: 11, lineHeight: 1.3 }}>{st.said}</div>
        </foreignObject>
      </svg>
      <Say>{st.token === 'end' ? `${st.out.join(' ')}: each operator now comes after the two numbers it works on.` : 'Before an operator goes on the stack, the ones there that go first come off.'}</Say>
    </Frame>
  );
}
