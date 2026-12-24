import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';

/** A variable is a named box; the sum is worked out from the boxes, so it follows them. */
export function VariableBoxes(): JSX.Element {
  const [a, setA] = useState(7);
  const box = (x: number, name: string, value: number, color: string) => (
    <g>
      <rect x={x} y={40} width={84} height={56} rx="6" fill="#26282c" stroke={color} strokeWidth="2" />
      <text x={x + 42} y={76} textAnchor="middle" fill={INK} fontSize="20" fontWeight="700" fontFamily={MONO}>
        {value}
      </text>
      <Text x={x + 42} y={114} text={`int ${name}`} middle />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="Three boxes labeled a, b and sum. a holds the number on the slider, b holds 5, and sum holds a plus b. Below them is the line the program prints, made from the three.">
        <Text x={8} y={20} text="Three boxes, each with a type and a name" color={DIM} />
        {box(8, 'a', a, BLUE)}
        {box(122, 'b', 5, BLUE)}
        {box(236, 'sum', a + 5, GREEN)}
        <Text x={104} y={72} text="+" middle bold />
        <Text x={218} y={72} text="=" middle bold />
        <rect x={6} y={130} width={318} height={30} rx="4" fill="#111" stroke={DIM} />
        <text x={14} y={150} fill={INK} fontSize="12" fontFamily={MONO}>
          {`${a} + 5 = ${a + 5}`}
        </text>
      </svg>
      <Slide name="a" min={0} max={20} value={a} set={setA} says={String(a)} />
      <Say>{a === 7 ? 'Change a. The sum is worked out from the boxes, so it changes too: nobody typed 12.' : `a is ${a} now, and sum followed it to ${a + 5}. That’s why you work it out instead of typing the answer.`}</Say>
    </Frame>
  );
}
