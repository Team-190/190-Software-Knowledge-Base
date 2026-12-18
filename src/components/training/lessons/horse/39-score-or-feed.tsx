import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

const END = 5;
const X = (t: number) => 8 + (t / END) * 314;

/** Two rows that start together. The second one waits, and the slower of the two things it waits for decides when fuel goes. */
export function SlowerOneDecides(): JSX.Element {
  const [wheel, setWheel] = useState(1.8);
  const [aim, setAim] = useState(0.8);
  const [where, setWhere] = useState<'SCORE' | 'FEED'>('SCORE');
  const go = Math.max(wheel, aim);
  const ready = (t: number, y: number, name: string, color: string) => (
    <g>
      <path d={`M${X(0)} ${y}H${X(t)}`} stroke={color} strokeWidth="3" />
      <circle cx={X(t)} cy={y} r="6" fill={color} />
      <Text x={X(t) + 11} y={y + 4.5} text={name} />
    </g>
  );
  return (
    <Frame>
      <Choice<'SCORE' | 'FEED'> label="Where the robot is" options={[['SCORE', 'In our zone'], ['FEED', 'Somewhere else']]} value={where} set={setWhere} />
      <svg viewBox="0 0 330 224" className={s.art} role="img" aria-label="A timeline of holding the shoot button. One row keeps the shooter's goal set the whole time. The row under it waits until the wheel is ready and the robot is aimed, and then feeds fuel until the button is let go.">
        <Text x={X(0)} y={14} text="Button pressed" bold color="#fff" />
        <Text x={X(END)} y={14} text="let go" end />
        <path d={`M${X(0)} 20V214M${X(END)} 20V214`} stroke={DIM} strokeDasharray="3 4" />
        <rect x={X(0)} y="28" width={X(END) - X(0)} height="32" rx="5" fill="#1c3f6b" stroke={BLUE} strokeWidth="2" />
        <Text x={X(0) + 10} y={48.5} text={`Keep setting the shooter’s goal: ${where}`} bold color="#fff" />
        <rect x={X(0)} y="74" width={X(go) - X(0)} height="32" rx="5" fill="#34373d" stroke={DIM} strokeWidth="2" />
        <Text x={X(0) + 10} y={94.5} text="Wait" bold />
        <rect x={X(go)} y="74" width={X(END) - X(go)} height="32" rx="5" fill="#1f7a53" stroke="#9be3c0" strokeWidth="2" />
        <Text x={X(go) + 10} y={94.5} text="Send fuel" bold color="#fff" />
        <path d={`M${X(go)} 106V190`} stroke={GREEN} strokeWidth="2" strokeDasharray="4 4" />
        <Text x={X(0)} y={128} text="What it’s waiting for:" />
        {ready(wheel, 148, 'shooter ready', ORANGE)}
        {ready(aim, 176, 'aimed', INK)}
        <Text x={X(0)} y={210} text="0 s" />
        <Text x={X(go)} y={210} text={`${go.toFixed(1)} s`} middle bold color="#9be3c0" />
        <Text x={X(END)} y={210} text="5 s" end />
      </svg>
      {(
        [
          ['Shooter', wheel, setWheel],
          ['Aiming', aim, setAim],
        ] as const
      ).map(([name, v, set]) => (
        <label key={name} className={s.slide}>
          <span className={s.named}>{name}</span>
          <input type="range" min={0.5} max={3} step={0.1} value={v} onChange={(e) => set(Number(e.target.value))} aria-valuetext={`${v} seconds`} />
          <span className={s.reading}>{v.toFixed(1)} s</span>
        </label>
      ))}
      <p className={s.say} aria-live="polite">
        {wheel === aim ? 'Both at once, so the fuel goes right away.' : wheel > aim ? 'It’s aimed early, but the fuel still waits for the shooter.' : 'The shooter is ready early, but the fuel still waits until the robot is aimed.'} The top row never waits.
      </p>
    </Frame>
  );
}
