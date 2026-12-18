import { useState, type JSX } from 'react';
import { DIM, FUEL, GREEN, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const SHOTS = [2, 3.2, 4.4];
/** Every shot lands a little short, from everywhere. One extra number fixes them all at once. */
export function AllALittleShort(): JSX.Element {
  const [extra, setExtra] = useState(0);
  const land = (d: number) => d - 0.45 + extra * 0.09; // made up
  const X = (m: number) => 316 - m * 60;
  const good = Math.abs(extra - 5) <= 1.5;
  return (
    <Frame>
      <svg viewBox="0 0 330 216" className={s.art} role="img" aria-label="Three shots from three distances, each flying in an arc toward the hub. Without the extra speed, all three land short by the same amount.">
        {SHOTS.map((d, i) => {
          const y = 66 + i * 66;
          const from = X(d);
          const to = from + land(d) * 60;
          return (
            <g key={d}>
              <path d={`M4 ${y}H326`} stroke={DIM} />
              <path d={`M300 ${y}v-22h-4m4 0M324 ${y}v-22h4`} stroke="#d9a514" strokeWidth="3" fill="none" />
              <rect x={from - 22} y={y - 16} width="24" height="14" rx="3" fill="#1c4f8f" stroke="#fff" strokeWidth="1.5" />
              <path d={`M${from} ${y - 16}Q${(from + to) / 2} ${y - 92} ${to} ${y - 4}`} fill="none" stroke={good ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
              <circle cx={to} cy={y - 7} r="7" fill={FUEL} />
              <Text x={from - 28} y={y - 5} text={`${d} m`} end />
            </g>
          );
        })}
      </svg>
      <Slide name="Extra speed" min={0} max={12} value={extra} set={setExtra} says={`${extra} rad/s`} />
      <Say>{good ? 'All three go in. One number moved every row of the table.' : extra < 5 ? 'The table was right last week. Today every shot lands a little short. Measuring every row again would take hours.' : 'Now they all go long.'}</Say>
    </Frame>
  );
}
