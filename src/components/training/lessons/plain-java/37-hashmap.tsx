import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const MAP: [string, number][] = [
  ['x', 4],
  ['total', 12.5],
  ['r', 3],
];
const ASK = ['x', 'total', 'y'] as const;
type Ask = (typeof ASK)[number];
const MONO = 'var(--ifm-font-family-monospace)';
/** A toy hash: which of four buckets a name goes in. */
const bucket = (k: string) => [...k].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;

/** A HashMap goes straight to the right bucket for a key, so lookups stay fast. */
export function NameLookup(): JSX.Element {
  const [ask, setAsk] = useState<Ask>('total');
  const b = bucket(ask);
  const found = MAP.find(([k]) => k === ask);
  return (
    <Frame>
      <Choice<Ask> label="Look up" options={ASK.map((a) => [a, `"${a}"`])} value={ask} set={setAsk} code />
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="Four buckets, each holding the names whose hash lands there, with their values. The name you look up is hashed, and an arrow goes straight to its bucket, without looking in the others. A name that isn't there gives containsKey false, and get gives null.">
        <text x={8} y={22} fill={INK} fontSize="12" fontFamily={MONO}>
          {`"${ask}" → bucket ${b}`}
        </text>
        {[0, 1, 2, 3].map((k) => (
          <g key={k}>
            <rect x={6 + k * 80} y={60} width={74} height={70} rx="6" fill="#26282c" stroke={k === b ? BLUE : DIM} strokeWidth={k === b ? 2.5 : 1} />
            <Text x={43 + k * 80} y={76} text={`bucket ${k}`} middle color={DIM} />
            {MAP.filter(([n]) => bucket(n) === k).map(([n, v], i) => (
              <text key={n} x={43 + k * 80} y={98 + i * 18} textAnchor="middle" fill={n === ask ? GREEN : INK} fontSize="11" fontWeight={n === ask ? 700 : 400} fontFamily={MONO}>
                {`${n} = ${v}`}
              </text>
            ))}
          </g>
        ))}
        <Arrow from={[110, 28]} to={[43 + b * 80, 56]} color={BLUE} width={2} />
        <text x={8} y={156} fill={INK} fontSize="12" fontFamily={MONO}>
          containsKey: <tspan fill={found ? GREEN : ORANGE}>{String(!!found)}</tspan>
        </text>
        <text x={8} y={174} fill={INK} fontSize="12" fontFamily={MONO}>
          get: <tspan fill={found ? GREEN : ORANGE}>{found ? found[1] : 'null'}</tspan>
        </text>
      </svg>
      <Say>{found ? 'Straight to one bucket: the other names are never looked at, however many there are.' : 'No value for y. get gives null, and a null can’t become a double: ask has first.'}</Say>
    </Frame>
  );
}
