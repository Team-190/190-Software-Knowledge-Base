import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

// The beam break, every 10 ms for 0.4 s: true when something blocks it. Coral tumbling in flickers it first.
const RAW = '0000011010011000110111111111111111111111'.split('').map((c) => c === '1');
const MS = 10;

/** Count coral only once the beam has stayed blocked for a while. Flickers don't last that long. */
export function StayedBlocked(): JSX.Element {
  const [wait, setWait] = useState(0);
  // `periodic` keeps the time of the last clear reading; coral counts once now is past that by `wait`.
  let clear = 0;
  const has = RAW.map((on, i) => {
    if (!on) clear = i * MS;
    return on && i * MS > clear + wait;
  });
  const first = has.indexOf(true);
  const flickers = has.slice(0, 19).some((x) => x);
  const X = (i: number) => 14 + i * 7.6;
  const lane = (y: number, row: boolean[], color: string, name: string) => (
    <g>
      <Text x={14} y={y - 6} text={name} />
      <rect x={X(0)} y={y} width={X(RAW.length) - X(0)} height="20" rx="3" fill="#2b2d31" />
      {row.map((on, i) => on && <rect key={i} x={X(i)} y={y} width="7.6" height="20" fill={color} />)}
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="Two rows over 0.4 seconds. The beam break flickers on and off as coral tumbles in, then stays on. Below, the code's 'has coral' only turns on once the beam has stayed blocked for the wait.">
        {lane(28, RAW, INK, 'Beam break, as read')}
        {lane(78, has, flickers ? ORANGE : GREEN, '“Has coral?”')}
        <path d={`M${X(19)} 22V104`} stroke={DIM} strokeDasharray="3 3" />
        <Text x={X(19) + 4} y={120} text="coral really in" />
        <Text x={14} y={142} text={first < 0 ? 'never' : `first says yes at ${first * MS} ms`} bold color="#fff" />
      </svg>
      <Slide name="Wait" min={0} max={80} step={10} value={wait} set={setWait} says={`${wait} ms`} />
      <Say>{flickers ? 'It says yes during the flickers, before the coral is all the way in.' : first < 0 ? 'Too long: it waits so long it never says yes here.' : 'The flickers are too short to count. It says yes once the coral really is in.'}</Say>
    </Frame>
  );
}
