import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';

/** A for loop counts: start, keep going while, step. The counter is a variable inside. */
export function TableLoop(): JSX.Element {
  const [n, setN] = useState(7);
  const [i, setI] = useState(3);
  return (
    <Frame>
      <svg viewBox="0 0 330 220" className={s.art} role="img" aria-label="The for loop's header split into its three parts: start at 1, keep going while i is at most 10, and add 1 each time. Below, the ten lines the loop prints. The line for the current value of i is lit, the ones before it are already printed, and the ones after aren't yet.">
        <rect x={6} y={6} width={318} height={30} rx="5" fill="#1e1e1e" stroke={DIM} />
        <text x={14} y={26} fill={INK} fontSize="12" fontFamily={MONO}>
          for (<tspan fill={BLUE}>int i = 1</tspan>; <tspan fill={GREEN}>i &lt;= 10</tspan>; <tspan fill={BLUE}>i++</tspan>)
        </text>
        <Text x={60} y={52} text="start" color={BLUE} />
        <Text x={140} y={52} text="keep going while" color={GREEN} />
        <Text x={262} y={52} text="step" color={BLUE} />
        {Array.from({ length: 10 }, (_, k) => k + 1).map((k) => {
          const y = 76 + ((k - 1) % 5) * 28;
          const x = k <= 5 ? 6 : 168;
          const now = k === i;
          return (
            <g key={k} opacity={k <= i ? 1 : 0.3}>
              <rect x={x} y={y - 16} width={156} height={22} rx="4" fill={now ? '#1d3552' : 'none'} stroke={now ? BLUE : 'none'} />
              <text x={x + 8} y={y} fill={INK} fontSize="12" fontFamily={MONO}>
                {`${n} x ${k} = ${n * k}`}
              </text>
            </g>
          );
        })}
      </svg>
      <Slide name="i" min={1} max={10} value={i} set={setI} says={`i = ${i}`} />
      <Slide name="n" min={1} max={12} value={n} set={setN} says={String(n)} />
      <Say>{i === 10 ? 'After i = 10, i++ makes it 11, i <= 10 is false, and the loop ends: exactly ten lines.' : `Time ${i} round, i is ${i}, so this time prints ${n} x ${i}.`}</Say>
    </Frame>
  );
}
