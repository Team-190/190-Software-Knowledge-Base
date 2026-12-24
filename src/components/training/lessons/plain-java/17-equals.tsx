import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const TYPED = ['quit', 'QUIT', 'quitter'] as const;
type Typed = (typeof TYPED)[number];
const MONO = 'var(--ifm-font-family-monospace)';

/** == asks "the same object?"; equals asks "the same text?". */
export function SameOrEqual(): JSX.Element {
  const [typed, setTyped] = useState<Typed>('quit');
  const obj = (x: number, label: string, text: string, color: string) => (
    <g>
      <rect x={x} y={70} width={120} height={40} rx="6" fill="#26282c" stroke={color} strokeWidth="2" />
      <text x={x + 60} y={95} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
        {`"${text}"`}
      </text>
      <Text x={x + 60} y={126} text={label} middle color={DIM} />
    </g>
  );
  const row = (y: number, code: string, v: boolean) => (
    <text x={14} y={y} fill={INK} fontSize="12" fontFamily={MONO}>
      {code} <tspan fill={v ? GREEN : ORANGE} fontWeight="700">{String(v)}</tspan>
    </text>
  );
  return (
    <Frame>
      <Choice<Typed> label="Someone types" options={TYPED.map((t) => [t, t])} value={typed} set={setTyped} code />
      <svg viewBox="0 0 330 220" className={s.art} role="img" aria-label="Two String objects in two different places: the constant QUIT, and the line someone typed. The variables line and QUIT point at them with arrows. Below, == is false because they're different objects, while equals compares the text, and equalsIgnoreCase compares it without caring about capitals.">
        <text x={70} y={22} textAnchor="middle" fill={BLUE} fontSize="12" fontFamily={MONO}>
          QUIT
        </text>
        <text x={260} y={22} textAnchor="middle" fill={BLUE} fontSize="12" fontFamily={MONO}>
          line
        </text>
        <Arrow from={[70, 28]} to={[70, 66]} color={BLUE} width={2} />
        <Arrow from={[260, 28]} to={[260, 66]} color={BLUE} width={2} />
        {obj(10, 'one object', 'quit', DIM)}
        {obj(200, 'another object', typed, DIM)}
        <rect x={6} y={140} width={318} height={74} rx="6" fill="#1e1e1e" stroke={DIM} />
        {row(162, 'line == QUIT', false)}
        {row(184, 'line.equals(QUIT)', typed === 'quit')}
        {row(206, 'line.equalsIgnoreCase(QUIT)', typed.toLowerCase() === 'quit')}
      </svg>
      <Say>{typed === 'quitter' ? 'Different text: every comparison says no, as it should.' : '== says false even though the text matches: what someone types is always a new object. Compare the text instead.'}</Say>
    </Frame>
  );
}
