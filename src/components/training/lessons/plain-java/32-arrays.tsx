import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const NUMS = [4, 8, 15, 16, 23, 42];
const MONO = 'var(--ifm-font-family-monospace)';

/** Walk the array by index from 0 to length - 1, adding as you go. */
export function ArrayMean(): JSX.Element {
  const [i, setI] = useState(0);
  const sum = NUMS.slice(0, i).reduce((a, b) => a + b, 0);
  const done = i === NUMS.length;
  return (
    <Frame>
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="An array of six numbers in a row of boxes, numbered 0 to 5 underneath. The loop's index i points at one box; the ones before it are already added into the sum. After the last box, i equals length and the loop stops, and the sum is divided by length.">
        {NUMS.map((n, k) => (
          <g key={k}>
            <rect x={6 + k * 53} y={30} width={48} height={40} rx="4" fill={k < i ? '#1d3552' : '#26282c'} stroke={k === i ? BLUE : DIM} strokeWidth={k === i ? 3 : 1} />
            <text x={30 + k * 53} y={56} textAnchor="middle" fill={INK} fontSize="15" fontFamily={MONO}>
              {n}
            </text>
            <Text x={30 + k * 53} y={88} text={`[${k}]`} middle color={DIM} />
          </g>
        ))}
        <Text x={8} y={18} text={done ? `i = ${i}: that's numbers.length, so the loop stops` : `i = ${i}`} color={done ? GREEN : BLUE} bold />
        <text x={8} y={122} fill={INK} fontSize="13" fontFamily={MONO}>
          {`sum = ${sum}`}
        </text>
        <text x={8} y={148} fill={done ? GREEN : DIM} fontSize="13" fontWeight={done ? 700 : 400} fontFamily={MONO}>
          {done ? `sum / numbers.length = ${sum} / ${NUMS.length} = ${Math.round((sum / NUMS.length) * 1e4) / 1e4}` : 'divide at the end'}
        </text>
      </svg>
      <Slide name="i" min={0} max={NUMS.length} value={i} set={setI} says={String(i)} />
      <Say>{done ? 'There is no box 6: the last index is length - 1. Using <= in the loop would crash here.' : `numbers[${i}] is ${NUMS[i]}. Add it, then move on.`}</Say>
    </Frame>
  );
}
