import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

type Wheels = 'straight' | 'x';
const rad = (d: number) => (d * Math.PI) / 180;
/** Corners from above, nose up, and which way each wheel points in an X. */
const CORNERS = [
  [-44, -44, 45],
  [44, -44, -45],
  [-44, 44, -45],
  [44, 44, 45],
] as const;

/** A wheel rolls along its length and grips sideways. Lined up, four wheels roll together. In an X, some of them always grip. */
export function ShoveIt(): JSX.Element {
  const [wheels, setWheels] = useState<Wheels>('straight');
  const [from, setFrom] = useState(0); // the shove's direction: 0 is toward the nose, clockwise
  const [moved, setMoved] = useState(0);
  const [shoving, setShoving] = useState(0);
  const push = { x: Math.sin(rad(from)), y: -Math.cos(rad(from)) };
  const points = (i: number) => (wheels === 'x' ? CORNERS[i][2] : 0); // clockwise from the nose
  const along = (i: number) => Math.abs(Math.cos(rad(from - points(i))));
  const rolls = wheels === 'straight' ? Math.cos(rad(from)) : 0;
  const box = useFrames((dt) => {
    if (shoving <= 0) return;
    setShoving(shoving - dt);
    setMoved((m) => m + rolls * dt * 52);
  });
  const start = () => {
    setMoved(calm() ? rolls * 44 : 0);
    setShoving(calm() ? 0 : 0.85);
  };
  const gripping = CORNERS.filter((_, i) => along(i) < 0.85).length;
  const say =
    wheels === 'x'
      ? `The wheels point different ways, so they can’t all roll at once. ${gripping === 4 ? 'From here, all four grip.' : 'From here, two still grip.'} There’s no good side to push from.`
      : Math.abs(rolls) > 0.85
        ? 'All four wheels line up with the shove. They just roll, and the robot goes with them.'
        : Math.abs(rolls) < 0.15
          ? 'From the side, the wheels grip. But the other team gets to pick where they push from.'
          : 'The robot still rolls forward or backward, just less.';
  return (
    <Frame box={box}>
      <Choice<Wheels> label="Wheels" options={[['straight', 'Wheels straight'], ['x', 'Wheels in an X']]} value={wheels} set={(w) => { setWheels(w); setMoved(0); setShoving(0); }} />
      <svg viewBox="0 0 330 262" className={s.art} role="img" aria-label="The robot from above being pushed, with its four wheels showing. With the wheels straight, a push from behind rolls the robot away. With the wheels in an X, at least two wheels grip whichever way the push comes from, so it stays put.">
        <rect x="2" y="2" width="326" height="258" rx="4" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <rect x="97" y="63" width="136" height="136" rx="8" fill="none" stroke={DIM} strokeWidth="1.5" strokeDasharray="4 5" />
        <g transform={`translate(165 ${(131 - moved).toFixed(1)})`}>
          <rect x="-68" y="-68" width="136" height="136" rx="8" fill="#1d3552" stroke={BLUE} strokeWidth="2.5" />
          <path d="M-11 -50l11 -13l11 13z" fill={BLUE} />
          {CORNERS.map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${points(i)})`}>
              <rect x="-8" y="-18" width="16" height="36" rx="4" fill="#1a1a1a" stroke={along(i) > 0.85 ? GREEN : ORANGE} strokeWidth="3" />
            </g>
          ))}
          <Arrow from={[-push.x * 34, -push.y * 34]} to={[push.x * 22, push.y * 22]} color={FUEL} width={6} />
        </g>
        <Text x={12} y={22} text="green: rolls" bold color="#9be3c0" />
        <Text x={318} y={22} text="orange: grips" end bold color={ORANGE} />
        <Text x={165} y={252} text="yellow: the shove" middle color={INK} />
      </svg>
      <label className={s.slide}>
        <span>Shove from</span>
        <input type="range" min={-180} max={180} step={15} value={from} onChange={(e) => { setFrom(Number(e.target.value)); setMoved(0); setShoving(0); }} aria-label="Which way the shove goes" aria-valuetext={`${from} degrees from the nose`} />
        <span className={s.reading}>{from === 0 ? 'behind' : Math.abs(from) === 180 ? 'front' : from === 90 ? 'left' : from === -90 ? 'right' : 'an angle'}</span>
      </label>
      <div className={s.controls}>
        <button type="button" onClick={start}>
          Shove it
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
