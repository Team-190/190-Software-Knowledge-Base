import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const X = 3.14159;
const MONO = 'var(--ifm-font-family-monospace)';
const fmt = (v: number) => String(Math.round(v * 1e6) / 1e6);

/** Rounding to places: move the point right, round to whole, move it back. */
export function RoundingSteps(): JSX.Element {
  const [places, setPlaces] = useState(2);
  const scale = 10 ** places;
  const up = X * scale;
  const rounded = Math.round(up);
  const back = rounded / scale;
  const rows: [string, string, string][] = [
    ['x', fmt(X), INK],
    [`x * ${scale}`, fmt(up), BLUE],
    ['Math.round(...)', String(rounded), BLUE],
    [`... / ${scale}`, fmt(back), GREEN],
  ];
  return (
    <Frame>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="Four steps from top to bottom: x is 3.14159; multiplied by 10 to the power places; rounded to a whole number; then divided by the same amount. The last line is x rounded to that many places.">
        {rows.map(([what, value, color], i) => (
          <g key={what}>
            <Text x={8} y={30 + i * 48} text={what} color={DIM} />
            <rect x={140} y={12 + i * 48} width={184} height={28} rx="5" fill="#26282c" stroke={color} strokeWidth="2" />
            <text x={232} y={31 + i * 48} textAnchor="middle" fill={INK} fontSize="14" fontFamily={MONO}>
              {value}
            </text>
            {i < 3 && <Arrow from={[232, 42 + i * 48]} to={[232, 58 + i * 48]} color={DIM} width={1.5} />}
          </g>
        ))}
      </svg>
      <Slide name="places" min={0} max={4} value={places} set={setPlaces} says={String(places)} />
      <Say>{`10 to the power ${places} is ${scale}: multiplying moves the point ${places} place${places === 1 ? '' : 's'} right, so Math.round keeps exactly the digits you want.`}</Say>
    </Frame>
  );
}
