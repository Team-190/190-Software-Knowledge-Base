import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Half25 } from './field';
import type { Path25 } from './paths25';

const SHADES = [GREEN, '#3987e5', '#c9a227', '#b26cd9'];

/** The dashboard's auto menu. The new entry only shows up once it's added; picking it shows the paths its routine drives. */
export function AutoMenu({ robot, entry, others, paths }: { robot: string; entry: string; others: string[]; paths: { name: string; seconds: number; points: Path25 }[] }): JSX.Element {
  const [added, setAdded] = useState(false);
  const [pick, setPick] = useState(others[0]);
  const names = [...others, ...(added ? [entry] : [])];
  const chosen = added && pick === entry;
  const total = paths.reduce((a, p) => a + p.seconds, 0);
  return (
    <Frame>
      <Check label="Add the routine to the chooser" on={added} set={(v) => { setAdded(v); setPick(v ? entry : others[0]); }} />
      <label className={s.slide}>
        <span>Auto</span>
        <select value={pick} onChange={(e) => setPick(e.target.value)}>
          {names.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
      <Half25 label={`The blue half of the field. When the new auto is picked, its ${paths.length} paths are drawn on it, numbered in order.`}>
        {({ X, Y }) => (
          <g>
            {chosen &&
              paths.map((p, i) => (
                <g key={p.name}>
                  <path d={p.points.map(([x, y], j) => `${j ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')} fill="none" stroke={SHADES[i % 4]} strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx={X(p.points[0][0])} cy={Y(p.points[0][1])} r="7" fill="#26282c" stroke={SHADES[i % 4]} strokeWidth="2" />
                  <Text x={X(p.points[0][0])} y={Y(p.points[0][1]) + 4} text={`${i + 1}`} middle bold color="#fff" />
                </g>
              ))}
            <Text x={6} y={16} text={chosen ? `${paths.length} paths, ${total.toFixed(1)} s of driving` : added ? `${robot} would run another auto` : 'The new auto isn’t in the menu'} bold color={chosen ? GREEN : added ? INK : ORANGE} />
          </g>
        )}
      </Half25>
      <Say>{!added ? 'The menu only lists what the container added. Nobody can pick this auto yet.' : chosen ? 'Picked. The routine is built from its function when auto starts, then drives these paths, scoring at the reef between them.' : 'Pick the new one from the menu.'}</Say>
    </Frame>
  );
}
