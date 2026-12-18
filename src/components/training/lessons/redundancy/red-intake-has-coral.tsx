import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

// The slide motor's current while intaking, every 20 ms. A coral jams at 1 s and pushes the slide back in, so the
// motor pushes out harder: the current goes the other way. Made up.
const CURRENT = Array.from({ length: 100 }, (_, i) => {
  const t = i * 0.02;
  return t < 1 ? 4 * Math.sin(t * 9) : -42 * (1 - Math.exp(-(t - 1) * 12)) + 3 * Math.sin(t * 23);
});

/** No sensor: a jammed coral shows up as the slide motor working hard. Which way it pushes doesn't matter. */
export function WorkingHard(): JSX.Element {
  const [abs, setAbs] = useState(false);
  const says = CURRENT.map((a) => (abs ? Math.abs(a) : a) >= 30);
  const first = says.indexOf(true);
  const X = (i: number) => 30 + i * 2.9;
  const Y = (a: number) => 90 - a * 1.4;
  return (
    <Frame>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The slide motor's current over two seconds. A coral jams at one second, and the current swings to about minus 42 amps. A dashed line marks 30 amps, and a strip below shows when the code says it has coral.">
        <path d={`M${X(0)} ${Y(0)}H${X(100)}`} stroke={DIM} />
        <path d={`M${X(0)} ${Y(30)}H${X(100)}`} stroke={GREEN} strokeDasharray="4 4" />
        {abs && <path d={`M${X(0)} ${Y(-30)}H${X(100)}`} stroke={GREEN} strokeDasharray="4 4" />}
        <Text x={X(100)} y={Y(30) - 4} text="30 A" end color={GREEN} />
        <path d={CURRENT.map((a, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(a).toFixed(1)}`).join('')} fill="none" stroke="#3987e5" strokeWidth="2.5" />
        <Text x={X(50)} y={20} text="coral jams" middle color={INK} />
        <path d={`M${X(50)} 26V150`} stroke={DIM} strokeDasharray="3 3" />
        <Text x={4} y={Y(0) + 4} text="0 A" color={INK} />
        <rect x={X(0)} y="160" width={X(100) - X(0)} height="14" rx="3" fill="#2b2d31" />
        {says.map((on, i) => on && <rect key={i} x={X(i)} y="160" width="2.9" height="14" fill={GREEN} />)}
        <Text x={4} y={186} text={first < 0 ? '“has coral?” never says yes' : `“has coral?” yes from ${(first * 0.02).toFixed(2)} s`} bold color={first < 0 ? ORANGE : '#fff'} />
      </svg>
      <Check label="Use the absolute value" on={abs} set={setAbs} />
      <Say>{abs ? 'However the motor pushes, working this hard means something is in the way.' : 'The motor is pushing hard the other way, so its current is negative. Never more than 30.'}</Say>
    </Frame>
  );
}
