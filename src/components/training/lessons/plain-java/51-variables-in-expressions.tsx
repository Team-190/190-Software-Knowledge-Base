import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const NAMES = ['ans', 'pi', 'x', 'nope'] as const;
type Name = (typeof NAMES)[number];
const MONO = 'var(--ifm-font-family-monospace)';
const PLACES: { ask: string; has: (n: string) => boolean; value: (n: string) => string }[] = [
  { ask: 'is it ans?', has: (n) => n === 'ans', value: () => '10 (the last answer)' },
  { ask: 'is it pi?', has: (n) => n === 'pi', value: () => '3.14159... (Math.PI)' },
  { ask: 'is it e?', has: (n) => n === 'e', value: () => '2.71828... (Math.E)' },
  { ask: 'variables.has(name)?', has: (n) => n === 'x', value: () => '3 (from x = 3)' },
];

/** valueOf asks each place in turn; a name in none of them is a mistake. */
export function NameResolve(): JSX.Element {
  const [name, setName] = useState<Name>('x');
  const hit = PLACES.findIndex((p) => p.has(name));
  return (
    <Frame>
      <Choice<Name> label="Name" options={NAMES.map((n) => [n, n])} value={name} set={setName} code />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="valueOf asks four questions in order: is the name ans, pi, e, or one in the variables map. The first yes gives its value. A name that gets four noes throws a CalcException that says it doesn't know the name.">
        {PLACES.map((p, i) => {
          const reached = hit < 0 || i <= hit;
          const on = i === hit;
          return (
            <g key={p.ask} opacity={reached ? 1 : 0.3}>
              <rect x={6} y={8 + i * 38} width={160} height={28} rx="5" fill="#26282c" stroke={on ? GREEN : BLUE} strokeWidth="2" />
              <text x={14} y={26 + i * 38} fill={INK} fontSize="11" fontFamily={MONO}>
                {p.ask}
              </text>
              <Text x={174} y={26 + i * 38} text={on ? p.value(name) : reached ? 'no' : ''} color={on ? GREEN : DIM} bold={on} />
            </g>
          );
        })}
        {hit < 0 && <Text x={8} y={180} text={`CalcException: I don't know ${name}`} color={ORANGE} bold />}
      </svg>
      <Say>{hit < 0 ? 'Not built in and never given a value: the person probably mistyped, so say which name.' : 'Built-in names are asked first, so nobody can make pi mean something else.'}</Say>
    </Frame>
  );
}
