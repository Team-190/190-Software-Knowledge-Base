import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import { Launcher } from '../horse/shooter';
import s from '../lessons.module.css';

const RATIO = 10; // made up
const GOAL = 20;
type Told = 'hood' | 'rotor' | 'nothing';
/** The simulated motor only knows what the code tells it. Tell it the hood's angle instead of the rotor's, and it pushes on and on. */
export function TellTheMotor(): JSX.Element {
  const [told, setTold] = useState<Told>('hood');
  const [hood, setHood] = useState(0);
  const thinks = (h: number) => (told === 'nothing' ? 0 : told === 'rotor' ? h : h / RATIO);
  const volts = (h: number) => Math.max(-12, Math.min(12, (GOAL - thinks(h)) * 0.8));
  const box = useFrames((dt) => setHood((h) => Math.max(0, Math.min(38, h + volts(h) * 3 * dt))));
  const at = useCalm() ? (told === 'rotor' ? GOAL : 38) : hood;
  const v = Math.abs(volts(at)) < 0.1 ? 0 : volts(at);
  const ok = told === 'rotor';
  const box2 = (x: number, y: number, w: number, name: string, value: string, color: string) => (
    <g>
      <rect x={x} y={y} width={w} height="48" rx="7" fill="#26282c" stroke={color} strokeWidth="2.5" />
      <Text x={x + w / 2} y={y + 20} text={name} middle />
      <Text x={x + w / 2} y={y + 38} text={value} middle bold color="#fff" />
    </g>
  );
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 226" className={s.art} role="img" aria-label="A loop. The simulated TalonFX gives volts to a physics model of the hood. The model gives back the hood's angle. Your code turns that into the motor's own angle and tells the TalonFX, which decides the next volts.">
        {box2(4, 6, 130, 'simulated TalonFX', `thinks ${thinks(at).toFixed(0)}°`, ok ? GREEN : ORANGE)}
        {box2(196, 6, 130, 'physics', `hood ${at.toFixed(0)}°`, BLUE)}
        <path d="M138 20H188m-8 -6l9 6l-9 6" fill="none" stroke={BLUE} strokeWidth="3" />
        <Text x={164} y={38} text={`${v.toFixed(0)} V`} middle bold color="#fff" />
        <path d="M261 58V92H69V62m-6 8l6 -9l6 9" fill="none" stroke={told === 'nothing' ? DIM : ok ? GREEN : ORANGE} strokeWidth="3" strokeDasharray={told === 'nothing' ? '3 6' : undefined} />
        <Text x={165} y={110} text={told === 'nothing' ? 'told nothing' : `motor is at ${(told === 'rotor' ? at * RATIO : at).toFixed(0)}°`} middle bold color={ok ? '#9be3c0' : ORANGE} />
        <g transform="translate(140 178) scale(.7)">
          <Launcher hood={at} plan={GOAL} aim />
        </g>
        <Text x={222} y={176} text={`goal ${GOAL}°`} />
        <Text x={222} y={194} text={`gears 1 : ${RATIO}`} />
      </svg>
      <Choice<Told>
        label="What the TalonFX is told"
        options={[
          ['nothing', 'Nothing'],
          ['hood', 'Hood’s angle'],
          ['rotor', 'Motor’s angle'],
        ]}
        value={told}
        set={(t) => {
          setTold(t);
          setHood(0);
        }}
      />
      <Say>{told === 'nothing' ? 'It never hears that the hood moved, so it pushes forever.' : told === 'hood' ? `The motor turns ${RATIO} times for each turn of the hood. It’s told the hood’s angle, so it thinks it has barely moved.` : 'The motor hears where it would really be, and stops the hood at the goal.'}</Say>
    </Frame>
  );
}
