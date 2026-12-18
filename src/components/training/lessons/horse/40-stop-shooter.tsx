import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, Text } from '../../figure/art';
import { Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Launcher } from './shooter';

type Off = 'none' | 'shooter' | 'floor' | 'both';
const EVERY = 0.45;
const SAY: Record<Off, string> = {
  none: 'The button is up, but nobody told anything to stop. It keeps shooting.',
  shooter: 'The wheel stopped, but the floor keeps pushing fuel into it. That’s a jam.',
  floor: 'No more fuel, but the wheel is still spinning. It wastes battery, and a fast wheel is dangerous.',
  both: 'Quiet. This is what letting go should do.',
};

/** Letting go has to stop two things. Stopping one of them causes a different problem each way. */
export function StopBoth(): JSX.Element {
  const [off, setOff] = useState<Off>('none');
  const [t, setT] = useState(0.2);
  const wheel = off === 'none' || off === 'floor';
  const floor = off === 'none' || off === 'shooter';
  const box = useFrames((dt) => off !== 'both' && setT(t + dt));
  const phase = t % EVERY;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="Horse's roller floor leading to its shooter. With both running, fuel flies out. With only the shooter stopped, fuel jams against the still wheel. With only the floor stopped, the wheel spins with nothing to shoot.">
        <g transform="translate(212 92)">
          <Launcher hood={18} turn={wheel ? t * 700 : 0} fuel={off === 'none' ? [phase - 0.3, phase + EVERY - 0.3] : off === 'shooter' ? [-0.05, -0.15, -0.25] : []} />
        </g>
        <path d="M14 170H170" stroke={floor ? BLUE : DIM} strokeWidth="6" strokeLinecap="round" />
        {Array.from({ length: 6 }, (_, i) => (
          <circle key={i} cx={22 + i * 25 + (off === 'none' ? (phase / EVERY) * 25 : off === 'shooter' ? Math.sin(t * 40 + i) : 0)} cy="158" r="9" fill={FUEL} />
        ))}
        <Text x={14} y={186} text={`Roller floor: ${floor ? 'running' : 'stopped'}`} bold={floor} color={floor ? '#fff' : undefined} />
        <Text x={322} y={186} text={`Wheel: ${wheel ? 'spinning' : 'stopped'}`} end bold={wheel} color={wheel ? '#fff' : undefined} />
        {off === 'shooter' && <Text x={156} y={94} text="jammed!" end bold color="#ffb59a" />}
      </svg>
      <p style={{ margin: 0 }}>The driver lets go. Stop:</p>
      <Choice<Off> label="What to stop" options={[['none', 'Nothing'], ['shooter', 'Shooter'], ['floor', 'Floor'], ['both', 'Both']]} value={off} set={setOff} />
      <p className={s.say} aria-live="polite">
        {SAY[off]}
      </p>
    </Frame>
  );
}
