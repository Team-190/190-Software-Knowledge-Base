import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

type Op = 'add' | 'subtract' | 'multiply' | 'divide';
const SIGN: Record<Op, string> = { add: '+', subtract: '-', multiply: '*', divide: '/' };
const DO: Record<Op, (a: number, b: number) => number> = { add: (a, b) => a + b, subtract: (a, b) => a - b, multiply: (a, b) => a * b, divide: (a, b) => a / b };
const MONO = 'var(--ifm-font-family-monospace)';
const show = (x: number) => (Number.isFinite(x) ? String(Math.round(x * 1e4) / 1e4) : x > 0 ? 'Infinity' : Number.isNaN(x) ? 'NaN' : '-Infinity');

/** A method takes its parameters in, and gives one value back with return. */
export function OperatorMachine(): JSX.Element {
  const [op, setOp] = useState<Op>('divide');
  const [a, setA] = useState(7);
  const [b, setB] = useState(2);
  const out = DO[op](a, b);
  return (
    <Frame>
      <Choice<Op> label="Method" options={(Object.keys(SIGN) as Op[]).map((o) => [o, o])} value={op} set={setOp} code />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="A box for the chosen Arithmetic method, with a and b going in at the top and the value it returns coming out at the bottom. Inside, its one line of code: return a, the operator, b.">
        <Text x={95} y={18} text={`a = ${a}`} middle color={BLUE} bold />
        <Text x={235} y={18} text={`b = ${b}`} middle color={BLUE} bold />
        <Arrow from={[95, 24]} to={[115, 50]} color={BLUE} width={2} />
        <Arrow from={[235, 24]} to={[215, 50]} color={BLUE} width={2} />
        <rect x={60} y={54} width={210} height={62} rx="8" fill="#26282c" stroke={INK} strokeWidth="1.5" />
        <text x={165} y={76} textAnchor="middle" fill={DIM} fontSize="11" fontFamily={MONO}>
          {`double ${op}(double a, double b)`}
        </text>
        <text x={165} y={100} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
          {`return a ${SIGN[op]} b;`}
        </text>
        <Arrow from={[165, 118]} to={[165, 142]} color={GREEN} width={2} />
        <text x={165} y={162} textAnchor="middle" fill={GREEN} fontSize="15" fontWeight="700" fontFamily={MONO}>
          {show(out)}
        </text>
      </svg>
      <Slide name="a" min={-10} max={10} value={a} set={setA} says={String(a)} />
      <Slide name="b" min={-10} max={10} value={b} set={setB} says={String(b)} />
      <Say>{op === 'divide' && b === 0 ? `Dividing doubles by 0 doesn’t crash: it gives ${show(out)}. Lesson 12 deals with that.` : `${op}(${a}, ${b}) gives back ${show(out)}. Whatever called it gets that value.`}</Say>
    </Frame>
  );
}
