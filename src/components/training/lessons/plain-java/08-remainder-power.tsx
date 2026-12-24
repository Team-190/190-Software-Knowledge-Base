import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

/** a % b: share a dots into groups of b, and count what's left over. */
export function LeftOver(): JSX.Element {
  const [a, setA] = useState(7);
  const [b, setB] = useState(3);
  const groups = Math.floor(a / b);
  const left = a % b;
  const dots = Array.from({ length: a }, (_, i) => i);
  return (
    <Frame>
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="a dots, put into groups of b. Each full group has a box around it. The dots left over, fewer than b, are a different color: how many there are is a % b.">
        {dots.map((i) => {
          const g = Math.floor(i / b);
          const inGroup = g < groups;
          const col = i % 10;
          const row = Math.floor(i / 10);
          return <circle key={i} cx={22 + col * 31} cy={34 + row * 34} r="9" fill={inGroup ? BLUE : FUEL} />;
        })}
        {Array.from({ length: groups }, (_, g) => g).flatMap((g) => {
          // A group can wrap onto the next row: draw a box for each row it's on.
          const first = g * b;
          const last = first + b - 1;
          const rows = [];
          for (let r = Math.floor(first / 10); r <= Math.floor(last / 10); r++) {
            const from = Math.max(first, r * 10) % 10;
            const to = Math.min(last, r * 10 + 9) % 10;
            rows.push(<rect key={`${g}-${r}`} x={9 + from * 31} y={21 + r * 34} width={(to - from) * 31 + 26} height={26} rx="13" fill="none" stroke={DIM} />);
          }
          return rows;
        })}
        <Text x={8} y={150} text={`${a} / ${b} is ${groups} groups, and ${a} % ${b} = ${left} left over`} bold />
      </svg>
      <Slide name="a" min={1} max={20} value={a} set={setA} says={String(a)} />
      <Slide name="b" min={1} max={7} value={b} set={setB} says={String(b)} />
      <Say>{left === 0 ? `${b} goes into ${a} exactly, so nothing is left over: ${a} % ${b} is 0. That’s how code checks for even numbers (x % 2 == 0).` : `The ${left} yellow ${left === 1 ? 'dot is' : 'dots are'} the remainder: never as many as ${b}.`}</Say>
    </Frame>
  );
}
