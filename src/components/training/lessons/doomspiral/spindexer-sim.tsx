import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

const STEPS = ['Battery volts → TalonFX', 'Motor volts → physics', 'Physics: one loop of time', 'Rotor → TalonFX'];
const MISS = ['No battery, so the TalonFX has nothing to give. 0 V.', 'The TalonFX puts out volts, but the physics model never hears about them.', 'The model has its volts, but no time ever passes for it. It’s frozen.', 'The model is spinning, but the TalonFX still reports 0. So does AdvantageScope.'];
/** Four messages, every loop. Leave one out, and something different goes wrong. */
export function LeaveOneOut(): JSX.Element {
  const [on, setOn] = useState([true, true, true, true]);
  const [speed, setSpeed] = useState(0);
  const [angle, setAngle] = useState(0);
  const volts = on[0] ? 12 : 0;
  const box = useFrames((dt) => {
    const next = on[2] ? speed + ((on[1] ? volts : 0) * 30 - speed) * Math.min(1, dt * 4) : speed * 0;
    setSpeed(next);
    setAngle(angle + next * dt);
  });
  const missing = on.indexOf(false);
  const reads = on[3] ? speed : 0;
  const node = (x: number, name: string, value: string, ok: boolean) => (
    <g>
      <rect x={x} y="30" width="122" height="54" rx="8" fill="#26282c" stroke={ok ? GREEN : ORANGE} strokeWidth="2.5" />
      <Text x={x + 61} y={50} text={name} middle />
      <Text x={x + 61} y={71} text={value} middle bold color="#fff" />
    </g>
  );
  const wire = (d: string, ok: boolean) => <path d={d} fill="none" stroke={ok ? BLUE : DIM} strokeWidth={ok ? 3 : 2} strokeDasharray={ok ? undefined : '3 5'} />;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 172" className={s.art} role="img" aria-label="The simulated TalonFX and the physics model, passing messages. The TalonFX gives volts. The model spins and sends back its speed.">
        {wire('M65 6V28m-6 -7l6 7l6 -7', on[0])}
        <Text x={76} y={18} text="battery" />
        {node(4, 'simulated TalonFX', `reads ${Math.round(reads / 3.6)}%`, on[0] && on[3])}
        {node(204, 'physics', `spins ${Math.round(speed / 3.6)}%`, on[1] && on[2])}
        {wire('M128 46H200m-8 -6l8 6l-8 6', on[1])}
        <Text x={164} y={38} text={`${volts} V`} middle />
        {wire('M202 70H130m8 -6l-8 6l8 6', on[3])}
        <g transform={`rotate(${angle % 360} 265 130)`}>
          <circle cx="265" cy="130" r="34" fill="#26282c" stroke={INK} strokeWidth="2.5" />
          <path d="M265 98V162M233 130H297" stroke={DIM} strokeWidth="3" />
          <circle cx="265" cy="106" r="7" fill="#d9a514" />
        </g>
        <Text x={214} y={134} text="the simulated floor" end />
      </svg>
      <div className={s.controls}>
        {STEPS.map((name, i) => (
          <Check key={name} label={name} on={on[i]} set={(v) => setOn(on.map((o, j) => (i === j ? v : o)))} />
        ))}
      </div>
      <Say>{missing < 0 ? 'All four messages get through. Untick one.' : MISS[missing]}</Say>
    </Frame>
  );
}
