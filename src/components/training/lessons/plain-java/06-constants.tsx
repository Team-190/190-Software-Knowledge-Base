import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Way = 'bare' | 'named';
const MONO = 'var(--ifm-font-family-monospace)';
const FILES = ['Calculator.java', 'Format.java', 'Memory.java'];

/** A bare number is copied everywhere it's used; a constant is written once and used by name. */
export function ConstantOrNot(): JSX.Element {
  const [way, setWay] = useState<Way>('bare');
  const [places, setPlaces] = useState(4);
  const bare = way === 'bare';
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Way> label="How the code says it" options={[['bare', 'A bare 4'], ['named', 'A constant']]} value={way} set={setWay} />
        <button type="button" className="button button--secondary button--sm" onClick={() => setPlaces(places === 4 ? 2 : 4)}>
          Change it to {places === 4 ? 2 : 4}
        </button>
      </div>
      <svg viewBox="0 0 330 210" className={s.art} role="img" aria-label="Three files that each use the number of decimal places. With a bare number, changing it means finding and changing it in all three files, and one is easy to miss. With a constant, the number is written once in Constants.java, and the three files use its name.">
        {!bare && (
          <g>
            <rect x={6} y={6} width={318} height={34} rx="4" fill="#26282c" stroke={GREEN} strokeWidth="2" />
            <text x={14} y={28} fill={INK} fontSize="11" fontFamily={MONO}>
              static final int DEFAULT_PLACES = <tspan fill={GREEN} fontWeight="700">{places}</tspan>;
            </text>
          </g>
        )}
        {FILES.map((f, i) => {
          const y = 56 + i * 50;
          const missed = bare && places !== 4 && i === 2;
          const value = bare ? (missed ? 4 : places) : 'DEFAULT_PLACES';
          return (
            <g key={f}>
              <Text x={8} y={y} text={f} color={DIM} />
              <rect x={6} y={y + 6} width={318} height={28} rx="4" fill="#1e1e1e" stroke={missed ? ORANGE : DIM} strokeWidth={missed ? 2 : 1} />
              <text x={14} y={y + 25} fill={INK} fontSize="11" fontFamily={MONO}>
                Format.number(x, <tspan fill={bare ? (missed ? ORANGE : INK) : GREEN} fontWeight="700">{value}</tspan>)
              </text>
              {missed && <Text x={318} y={y + 25} text="missed!" end color={ORANGE} bold />}
            </g>
          );
        })}
      </svg>
      <Say>
        {bare
          ? places === 4
            ? 'The same 4, typed in three places. Now change it.'
            : 'Two changed, one missed: the calculator now shows different places in different spots.'
          : 'One line to change, and every file that uses the name follows it.'}
      </Say>
    </Frame>
  );
}
