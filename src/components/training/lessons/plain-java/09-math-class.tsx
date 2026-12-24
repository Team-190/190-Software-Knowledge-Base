import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Item = 'sqrt' | 'PI' | 'max' | 'abs' | 'pow';
const ITEMS: Record<Item, { code: string; gives: string; kind: 'method' | 'field'; says: string }> = {
  sqrt: { code: 'Math.sqrt(2)', gives: '1.4142135623730951', kind: 'method', says: 'A method: it takes a number in its parentheses and gives back the square root.' },
  PI: { code: 'Math.PI', gives: '3.141592653589793', kind: 'field', says: 'A field: a value, not something to do, so there are no parentheses.' },
  max: { code: 'Math.max(3, 8)', gives: '8', kind: 'method', says: 'A method with two parameters. It gives back the bigger one.' },
  abs: { code: 'Math.abs(-5)', gives: '5', kind: 'method', says: 'The size of a number, without its sign.' },
  pow: { code: 'Math.pow(2, 10)', gives: '1024.0', kind: 'method', says: 'What you used in lesson 8. Methods and fields are listed separately in the docs.' },
};

/** Math: static methods and fields, reached through the class name. */
export function MathToolbox(): JSX.Element {
  const [item, setItem] = useState<Item>('sqrt');
  const it = ITEMS[item];
  return (
    <Frame>
      <Choice<Item> label="From Math" options={(Object.keys(ITEMS) as Item[]).map((i) => [i, i])} value={item} set={setItem} code />
      <svg viewBox="0 0 330 140" className={s.art} role="img" aria-label="The chosen part of Math, written as code, with what it gives back below it. A tag says whether it's a method, with parentheses, or a field, without them.">
        <rect x={6} y={10} width={318} height={50} rx="6" fill="#26282c" stroke={it.kind === 'method' ? BLUE : ORANGE} strokeWidth="2" />
        <text x={165} y={42} textAnchor="middle" fill={INK} fontSize="18" fontFamily="var(--ifm-font-family-monospace)">
          <tspan fill={DIM}>Math.</tspan>
          {it.code.slice(5)}
        </text>
        <rect x={130} y={68} width={70} height={20} rx="10" fill={it.kind === 'method' ? BLUE : ORANGE} />
        <Text x={165} y={82} text={it.kind} middle bold color="#fff" />
        <text x={165} y={122} textAnchor="middle" fill={GREEN} fontSize="15" fontWeight="700" fontFamily="var(--ifm-font-family-monospace)">
          {it.gives}
        </text>
      </svg>
      <Say>{it.says} No need to make a Math first: these are static.</Say>
    </Frame>
  );
}
