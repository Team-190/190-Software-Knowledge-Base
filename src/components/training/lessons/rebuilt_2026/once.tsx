import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { calm, Frame, Say, useFrames } from '../Frame';
import { lookup } from '../horse/shooter';
import s from '../lessons.module.css';

const END = 5.4;
const start = { x: 1.3, way: 0, goal: 1.3, pressed: false };
/** One command sets the goal and is done. The other keeps setting it, so it follows the robot. `zone` shows a state instead of a speed. */
export function OnceOrAlways({ zone }: { zone?: boolean }): JSX.Element {
  const [now, setNow] = useState(start);
  const box = useFrames((dt) => {
    if (!now.way) return;
    const x = now.x + dt * 0.9;
    setNow(x >= END ? { ...now, x: END, way: 0 } : { ...now, x });
  });
  const X = (m: number) => 20 + (m / 6) * 300;
  const says = (d: number) => (zone ? (d < 3.6 ? 'SCORE' : 'FEED') : `${lookup(d * 0.82).speed.toFixed(0)} rad/s`);
  const row = (y: number, name: string, at: number, follows: boolean) => {
    const ok = says(at) === says(now.x);
    return (
      <g>
        <Text x={10} y={y + 14} text={name} bold />
        <rect x="200" y={y - 4} width="122" height="30" rx="6" fill="#26282c" stroke={!now.pressed ? DIM : ok ? GREEN : ORANGE} strokeWidth="2.5" />
        <Text x={261} y={y + 16} text={now.pressed ? says(at) : 'no goal yet'} middle bold color="#fff" />
        {follows && now.pressed && <Text x={192} y={y + 15} text="↻" end bold color="#9be3c0" />}
      </g>
    );
  };
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 194" className={s.art} role="img" aria-label="The robot drives away from the hub. The goal that was set once stays the same. The goal that's set every loop changes as the robot moves.">
        {zone && <rect x={X(0)} y="8" width={X(3.6) - X(0)} height="60" fill={BLUE} fillOpacity="0.2" stroke={BLUE} strokeDasharray="4 3" />}
        {zone && <Text x={X(1.8)} y={24} text="our zone" middle color="#86b6ef" />}
        <path d="M4 68H326" stroke={DIM} strokeWidth="3" />
        <path d="M8 66V34h20v32" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <rect x={X(now.x) - 15} y="42" width="30" height="20" rx="4" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
        <circle cx={X(now.x) - 8} cy="63" r="4.5" fill="#34373d" stroke="#fff" />
        <circle cx={X(now.x) + 8} cy="63" r="4.5" fill="#34373d" stroke="#fff" />
        {row(92, 'Set once', now.goal, false)}
        {row(132, 'Set every loop', now.x, true)}
        <Text x={10} y={184} text={now.pressed ? `it should be ${says(now.x)}` : ''} />
      </svg>
      <div className={s.controls}>
        <button type="button" disabled={now.way !== 0} onClick={() => setNow(calm() ? { x: END, way: 0, goal: 1.3, pressed: true } : { ...start, way: 1, pressed: true })}>
          Set both, then drive away
        </button>
      </div>
      <Say>{!now.pressed ? 'Both commands start with the same goal.' : now.x < (zone ? 3.6 : 2) ? 'Same so far.' : 'The first command set its goal and left. The second one is still there, asking again every loop.'}</Say>
    </Frame>
  );
}
