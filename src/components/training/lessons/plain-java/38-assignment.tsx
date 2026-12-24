import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const LINES = ['x = 2 + 3', 'total=1+1', '2x = 1', ' = 4'] as const;
type Line = (typeof LINES)[number];
const MONO = 'var(--ifm-font-family-monospace)';
const isName = (t: string) => /^[A-Za-z][A-Za-z0-9]*$/.test(t);

/** Split at the first =: a name on the left, a calculation on the right. */
export function AssignSplit(): JSX.Element {
  const [line, setLine] = useState<Line>('x = 2 + 3');
  const at = line.indexOf('=');
  const name = line.slice(0, at).trim();
  const right = line.slice(at + 1);
  const ok = isName(name);
  // Every right side here is a sum.
  const value = ok ? right.split('+').reduce((a, b) => a + Number(b), 0) : undefined;
  return (
    <Frame>
      <Choice<Line> label="Typed" options={LINES.map((l) => [l, l.trim() === '= 4' ? '" = 4"' : l])} value={line} set={setLine} code />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The line, one character per box, with the first equals sign marked and its index. The part before it, trimmed, is the name; the part after is worked out. If the name isn't a name, a CalcException stops it before anything is stored.">
        {[...line].map((c, k) => (
          <g key={k}>
            <rect x={6 + k * 22} y={10} width={20} height={26} rx="3" fill={k === at ? '#3a2a10' : k < at ? '#1d3552' : '#26282c'} stroke={k === at ? ORANGE : DIM} />
            <text x={16 + k * 22} y={28} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
              {c === ' ' ? '·' : c}
            </text>
          </g>
        ))}
        <Text x={16 + at * 22} y={52} text={`indexOf('=') is ${at}`} middle color={ORANGE} />
        <text x={8} y={84} fill={INK} fontSize="12" fontFamily={MONO}>
          name: <tspan fill={ok ? GREEN : ORANGE} fontWeight="700">{`"${name}"`}</tspan>
          {ok ? '' : '  not a name'}
        </text>
        <text x={8} y={106} fill={ok ? INK : DIM} fontSize="12" fontFamily={MONO}>
          {`right side: "${right}"`}
        </text>
        <text x={8} y={146} fill={ok ? GREEN : ORANGE} fontSize="13" fontWeight="700" fontFamily={MONO}>
          {ok ? `${name} = ${value}, and 5 is printed` : 'throw new CalcException(...)'}
        </text>
      </svg>
      <Say>{ok ? 'substring before the = (trimmed) is the name; after it is a calculation like any other.' : name === '' ? 'Nothing before the =: there’s no name to store anything under.' : 'A name starts with a letter. Throwing stops assign before anything is stored.'}</Say>
    </Frame>
  );
}
