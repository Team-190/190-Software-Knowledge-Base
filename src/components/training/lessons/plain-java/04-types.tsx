import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Kind = 'int' | 'double';
const MONO = 'var(--ifm-font-family-monospace)';

/** int / int throws the decimals away; one double is enough to keep them. */
export function IntOrDouble(): JSX.Element {
  const [left, setLeft] = useState<Kind>('int');
  const [right, setRight] = useState<Kind>('int');
  const ints = left === 'int' && right === 'int';
  const text = `${left === 'int' ? '7' : '7.0'} / ${right === 'int' ? '2' : '2.0'}`;
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Kind> label="7 is an" options={[['int', '7'], ['double', '7.0']]} value={left} set={setLeft} code />
        <Choice<Kind> label="2 is an" options={[['int', '2'], ['double', '2.0']]} value={right} set={setRight} code />
      </div>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="A number line from 0 to 4 with a mark at the answer of 7 divided by 2. With two ints the mark is at 3, and the half after it is crossed out. With either number a double the mark is at 3.5.">
        <text x={165} y={28} textAnchor="middle" fill={INK} fontSize="16" fontFamily={MONO}>
          {text} = <tspan fill={ints ? ORANGE : GREEN} fontWeight="700">{ints ? '3' : '3.5'}</tspan>
        </text>
        <Text x={165} y={48} text={ints ? 'an int: whole numbers only' : 'a double: decimals kept'} middle color={DIM} />
        <path d="M25 100H305" stroke={DIM} strokeWidth="1.5" />
        {[0, 1, 2, 3, 4].map((n) => (
          <g key={n}>
            <path d={`M${25 + n * 70} 94v12`} stroke={DIM} />
            <Text x={25 + n * 70} y={124} text={String(n)} middle />
          </g>
        ))}
        <rect x={25} y={88} width={(ints ? 3 : 3.5) * 70} height={10} rx="2" fill={ints ? ORANGE : GREEN} />
        {ints && (
          <g>
            <rect x={235} y={88} width={35} height={10} rx="2" fill="none" stroke={ORANGE} strokeDasharray="3 2" />
            <path d="M238 84l29 18M267 84l-29 18" stroke={ORANGE} strokeWidth="1.5" />
            <Text x={252} y={78} text="the .5 is thrown away" middle color={ORANGE} />
          </g>
        )}
        <Text x={8} y={146} text={`7 > 2 is a boolean: true`} color={BLUE} />
      </svg>
      <Say>{ints ? 'Both are ints, so Java gives an int: 3, not 3.5. No error, just the wrong answer.' : 'One double is enough: Java works it out in doubles and keeps the .5.'}</Say>
    </Frame>
  );
}
