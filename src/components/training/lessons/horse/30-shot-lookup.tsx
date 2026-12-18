import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { lookup, SHOTS } from './shooter';

const ROW = 22;
const Y = (row: number) => 40 + row * ROW;

/** A finger sliding down the measured shots. Between two rows, the answer is between them too. */
export function BetweenRows(): JSX.Element {
  const [far, setFar] = useState(2.25);
  const { row, part, hood, speed } = lookup(far);
  const y = Y(row + part);
  const off = far < SHOTS[0][0] || far > SHOTS.at(-1)![0];
  const near = (i: number) => i === row || (part > 0 && i === row + 1);
  return (
    <Frame>
      <svg
        viewBox="0 0 330 286"
        className={s.art}
        role="img"
        aria-label="The nine measured shots from lesson 28, as rows: distance, hood angle and flywheel speed. A pointer at the robot's distance slides between the rows. The answer underneath is the same part of the way between the two nearest rows. Closer than the first row or farther than the last, it stays at that row."
      >
        {['Distance', 'Hood', 'Flywheel'].map((name, i) => (
          <Text key={name} x={[112, 200, 310][i]} y={18} text={name} end bold />
        ))}
        {SHOTS.map(([d, h, v], i) => (
          <g key={d}>
            {near(i) && <rect x="44" y={Y(i) - ROW / 2 + 1} width="280" height={ROW - 2} rx="3" fill="#1c3f6b" />}
            <Text x={112} y={Y(i) + 4.5} text={`${d} m`} end color={near(i) ? '#fff' : INK} />
            <Text x={200} y={Y(i) + 4.5} text={`${h}°`} end color={near(i) ? '#fff' : INK} />
            <Text x={310} y={Y(i) + 4.5} text={`${v} rad/s`} end color={near(i) ? '#fff' : INK} />
          </g>
        ))}
        <path d={`M14 ${Y(0)}V${Y(SHOTS.length - 1)}`} stroke={DIM} strokeWidth="2" />
        <path d={`M8 ${y}H322`} stroke={BLUE} strokeWidth="2" strokeDasharray="4 4" />
        <path d={`M40 ${y}l-14 -8v16z`} fill={BLUE} />
        <circle cx="14" cy={y} r="6" fill={BLUE} stroke="#fff" strokeWidth="1.5" />
        <rect x="2" y="240" width="326" height="40" rx="6" fill="#26282c" stroke={BLUE} strokeWidth="2" />
        <Text x={112} y={265} text={`${far.toFixed(2)} m`} end bold color="#fff" />
        <Text x={200} y={265} text={`${hood.toFixed(1)}°`} end bold color="#fff" />
        <Text x={310} y={265} text={`${speed.toFixed(0)} rad/s`} end bold color="#fff" />
      </svg>
      <label className={s.slide}>
        <span>Close</span>
        <input type="range" min={0.5} max={5.5} step={0.01} value={far} aria-label="Distance to the hub" aria-valuetext={`${far.toFixed(2)} meters`} onChange={(e) => setFar(Number(e.target.value))} />
        <span>Far</span>
      </label>
      <p className={s.say} aria-live="polite">
        {off ? 'Past the end of the table, it uses the last row it has. Nobody measured a shot from here.' : part === 0 ? 'Right on a measured shot.' : `${Math.round(part * 100)}% of the way from one row to the next, so both answers are too.`}
      </p>
    </Frame>
  );
}
