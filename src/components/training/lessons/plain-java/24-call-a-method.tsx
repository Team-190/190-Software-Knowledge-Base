import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';
const r = (v: number) => String(Math.round(v * 1000) / 1000);

/** hypotenuse is built from square and Math.sqrt: calls inside calls, worked out inside first. */
export function MethodCalls(): JSX.Element {
  const [a, setA] = useState(3);
  const [b, setB] = useState(4);
  const c = Math.hypot(a, b);
  const S = 14;
  return (
    <Frame>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A right triangle with short sides a and b and the long side c. Beside it, the calls that work out c: square of a and square of b are worked out first, added, and then Math.sqrt of the sum is c.">
        <path d={`M20 ${180}h${a * S}L20 ${180 - b * S}Z`} fill="#1d3552" stroke={BLUE} strokeWidth="2" />
        <Text x={20 + (a * S) / 2} y={196} text={`a = ${a}`} middle color={BLUE} />
        <Text x={14} y={180 - (b * S) / 2} text={`b = ${b}`} end color={BLUE} />
        <Text x={28 + (a * S) / 2} y={176 - (b * S) / 2} text={`c = ${r(c)}`} color={GREEN} bold />
        <text x={176} y={34} fill={INK} fontSize="11" fontFamily={MONO}>
          square(a)
        </text>
        <Text x={318} y={34} text={String(a * a)} end color={ORANGE} />
        <text x={176} y={58} fill={INK} fontSize="11" fontFamily={MONO}>
          square(b)
        </text>
        <Text x={318} y={58} text={String(b * b)} end color={ORANGE} />
        <path d="M176 68H318" stroke={DIM} />
        <text x={176} y={88} fill={INK} fontSize="11" fontFamily={MONO}>
          added
        </text>
        <Text x={318} y={88} text={String(a * a + b * b)} end color={ORANGE} />
        <text x={176} y={116} fill={INK} fontSize="11" fontFamily={MONO}>
          Math.sqrt(...)
        </text>
        <Text x={318} y={116} text={r(c)} end color={GREEN} bold />
        <Text x={176} y={146} text="inside first, then out" color={DIM} />
      </svg>
      <Slide name="a" min={1} max={8} value={a} set={setA} says={String(a)} />
      <Slide name="b" min={1} max={8} value={b} set={setB} says={String(b)} />
      <Say>{Number.isInteger(c) ? `${a}, ${b}, ${c}: a triangle whose sides are all whole numbers.` : `Java works out the innermost calls first: the two squares, then the sum, then the root.`}</Say>
    </Frame>
  );
}
