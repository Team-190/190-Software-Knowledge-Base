import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

const [CX, CY, R] = [165, 124, 84];
const rad = (d: number) => (d * Math.PI) / 180;
const at = (d: number, r: number): [number, number] => [CX + r * Math.cos(rad(d)), CY - r * Math.sin(rad(d))];
const nearest = (d: number) => Math.round(d / 90) * 90;
const name = (d: number) => `${((d % 360) + 360) % 360}°`;

/** The nearest side is picked once, at the press. Turning afterwards doesn't change what was picked. */
export function NearestSide(): JSX.Element {
  const [heading, setHeading] = useState(62);
  const [side, setSide] = useState<number>();
  const [held, setHeld] = useState(false);
  const box = useFrames((dt) => {
    if (held && side !== undefined && heading !== side) setHeading(heading + Math.max(-dt * 130, Math.min(dt * 130, side - heading)));
  });
  const near = nearest(heading);
  const pull = () => {
    setSide(near);
    setHeld(true);
    if (calm()) setHeading(near);
  };
  const say = held
    ? `It picked ${name(side!)} when you pulled the trigger, and turns to it. Let go, then turn the robot yourself.`
    : side === undefined
      ? 'The robot is somewhere between two sides. Which one would the trigger pick? Turn it and watch the green one.'
      : near !== side
        ? `${name(near)} is nearer now, but ${name(side)} is still the one it remembers. The next pull picks again.`
        : `It still remembers ${name(side)}.`;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 250" className={s.art} role="img" aria-label="The robot from above inside a circle with the four straight directions marked. The nearest one is lit. Dashed lines halfway between them show where the nearest one changes. Pulling the trigger remembers the nearest one and turns the robot to it.">
        <circle cx={CX} cy={CY} r={R} fill="#26282c" stroke={DIM} strokeWidth="2" />
        {[45, 135, 225, 315].map((d) => (
          <path key={d} d={`M${CX} ${CY}L${at(d, R).join(' ')}`} stroke={DIM} strokeWidth="1.5" strokeDasharray="4 5" />
        ))}
        {[0, 90, 180, 270].map((d) => {
          const on = name(near) === name(d);
          const [x, y] = at(d, R + 22);
          return (
            <g key={d}>
              <path d={`M${at(d, R - 10).join(' ')}L${at(d, R + 4).join(' ')}`} stroke={on ? GREEN : INK} strokeWidth={on ? 6 : 3} />
              <Text x={x} y={y + 4} text={name(d)} middle bold={on} color={on ? '#9be3c0' : INK} />
            </g>
          );
        })}
        <path d={`M${at(heading, 34).join(' ')}L${at(heading, R - 4).join(' ')}`} stroke={BLUE} strokeWidth="3" />
        <RobotTop x={CX} y={CY} heading={heading} size={21} />
        <Text x={8} y={20} text="green: nearest" color="#9be3c0" bold />
        <Text x={322} y={20} end text={`remembered: ${side === undefined ? 'nothing yet' : name(side)}`} color={side === undefined ? INK : ORANGE} bold />
      </svg>
      <label className={s.slide}>
        <span>Facing</span>
        <input type="range" min={-80} max={260} step={2} value={Math.round(heading)} onChange={(e) => { setHeld(false); setHeading(Number(e.target.value)); }} aria-valuetext={name(Math.round(heading))} />
        <span className={s.reading}>{name(Math.round(heading))}</span>
      </label>
      <div className={s.controls}>
        <button type="button" onClick={held ? () => setHeld(false) : pull}>
          {held ? 'Let go' : 'Pull the trigger'}
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
