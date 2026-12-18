import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, INK, ORANGE, Spin, Text } from '../../figure/art';
import { Frame, Say, Slide, useFrames } from '../Frame';
import s from '../lessons.module.css';

/** Fuel between two rollers goes forward by how much they agree, and spins by how much they don't. */
export function BothRollers(): JSX.Element {
  const [top, setTop] = useState(8);
  const [bottom, setBottom] = useState(0);
  const [at, setAt] = useState({ x: 60, spin: 0, top: 0, bottom: 0 });
  const go = (top + bottom) / 2;
  const twist = (top - bottom) / 2;
  const box = useFrames((dt) => setAt((a) => ({ x: ((a.x + go * 9 * dt + 320) % 320), spin: a.spin + twist * 60 * dt, top: a.top - top * 18 * dt, bottom: a.bottom + bottom * 18 * dt })));
  const roller = (y: number, v: number, turned: number) => (
    <g>
      <g transform={`translate(165 ${y}) rotate(${turned})`}>
        <circle r="34" fill="#34373d" stroke={v ? BLUE : INK} strokeWidth="3" />
        <path d="M-24 0H24M0 -24V24" stroke={v ? BLUE : DIM} strokeWidth="3" />
      </g>
      {v !== 0 && <Spin x={165} y={y} r={42} back={y < 100 ? v > 0 : v < 0} color={BLUE} />}
    </g>
  );
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 208" className={s.art} role="img" aria-label="Fuel between the tunnel's top and bottom rollers, from the side. When both pull the same way, the fuel goes through. When only one turns, the fuel goes half as fast and spins.">
        {roller(50, top, at.top)}
        {roller(158, bottom, at.bottom)}
        <g transform={`translate(${at.x} 104) rotate(${at.spin})`}>
          <circle r="20" fill={FUEL} stroke="#7a5c08" strokeWidth="2" />
          <path d="M0 -20V-6" stroke="#7a5c08" strokeWidth="4" />
        </g>
        <Text x={326} y={20} text="to the shooter →" end color={ORANGE} />
      </svg>
      <Slide name="Top" min={-8} max={8} value={top} set={setTop} says={`${top} V`} />
      <Slide name="Bottom" min={-8} max={8} value={bottom} set={setBottom} says={`${bottom} V`} />
      <Say>{go === 0 ? (top ? 'They fight each other. The fuel spins in place.' : 'Both stopped.') : Math.abs(twist) < 0.5 ? 'Both pull the same way, equally fast. The fuel goes straight through.' : 'The fuel moves, but it spins too, and it goes slower than the faster roller.'}</Say>
    </Frame>
  );
}
