import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const FUNCS = {
  sqrt: { code: 'Math::sqrt', f: Math.sqrt, kind: 'a method reference to Math.sqrt' },
  abs: { code: 'Math::abs', f: Math.abs, kind: 'a method reference' },
  round: { code: 'x -> Math.round(x)', f: Math.round, kind: 'a lambda: Math.round gives back a long, and this turns it into a double' },
  square: { code: 'Arithmetic::square', f: (x: number) => x * x, kind: 'a method reference to your own method from lesson 23' },
  cube: { code: 'Arithmetic::cube', f: (x: number) => x * x * x, kind: 'a method reference to your own method' },
};
type F = keyof typeof FUNCS;
const MONO = 'var(--ifm-font-family-monospace)';

/** A map from name to function: look one up, then call it with applyAsDouble. */
export function FunctionMap(): JSX.Element {
  const [name, setName] = useState<F>('sqrt');
  const [x, setX] = useState(16);
  const fn = FUNCS[name];
  const out = fn.f(x);
  return (
    <Frame>
      <Choice<F> label="Function" options={(Object.keys(FUNCS) as F[]).map((f) => [f, f])} value={name} set={setName} code />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="The map of functions: each name on the left, and on the right the lambda or method reference stored for it. The chosen name's row is lit. An arrow takes x into that function with applyAsDouble, and the answer comes out below.">
        {(Object.keys(FUNCS) as F[]).map((f, i) => (
          <g key={f}>
            <text x={14} y={22 + i * 22} fill={f === name ? GREEN : DIM} fontSize="11.5" fontFamily={MONO} fontWeight={f === name ? 700 : 400}>
              {`"${f}"`}
            </text>
            <text x={96} y={22 + i * 22} fill={f === name ? INK : DIM} fontSize="11.5" fontFamily={MONO}>
              {FUNCS[f].code}
            </text>
          </g>
        ))}
        <rect x={6} y={6} width={318} height={112} rx="5" fill="none" stroke={DIM} />
        <Text x={8} y={140} text="f.applyAsDouble(x)" color={BLUE} />
        <Arrow from={[150, 136]} to={[190, 136]} color={BLUE} width={2} />
        <text x={200} y={141} fill={GREEN} fontSize="14" fontWeight="700" fontFamily={MONO}>
          {`${name}(${x}) = ${Math.round(out * 1000) / 1000}`}
        </text>
      </svg>
      <Slide name="x" min={-20} max={20} step={0.5} value={x} set={setX} says={String(x)} />
      <Say>{`${fn.code} is ${fn.kind}. In the map it’s a value, like a number would be.${name === 'sqrt' && x < 0 ? ' A negative root is NaN: the calculator shows an error.' : ''}`}</Say>
    </Frame>
  );
}
