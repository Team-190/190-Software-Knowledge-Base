import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const MIN = 0;
const MAX = 100; // degrees, made up for the drawing
const START = 55; // where it really is at power-on

/** The motor refuses to drive below what it thinks is the bottom. Claim the top first, so it's allowed all the way down. */
export function ClaimTheTop(): JSX.Element {
  const [claim, setClaim] = useState(false);
  const [phase, setPhase] = useState<'off' | 'down' | 'stuck' | 'done'>('off');
  const [at, setAt] = useState(START);
  const [thinks, setThinks] = useState(MIN);
  const box = useFrames((dt) => {
    if (phase !== 'down') return;
    if (thinks <= MIN) return setPhase(at > MIN ? 'stuck' : 'done');
    const step = Math.min(dt * 40, at - MIN);
    if (step <= 0) {
      setThinks(MIN);
      return setPhase('done');
    }
    setAt(at - step);
    setThinks(thinks - step);
  });
  const arm = (a: number, color: string, dashed?: boolean) => <path d={`M120 140L${120 + 90 * Math.cos(rad(a))} ${140 - 90 * Math.sin(rad(a))}`} stroke={color} strokeWidth={dashed ? 3 : 8} strokeLinecap="round" strokeDasharray={dashed ? '5 5' : undefined} />;
  return (
    <Frame box={box}>
      <Check label="Claim the top first" on={claim} set={setClaim} />
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="Redundancy's algae arm from the side, and a dashed arm where the motor thinks it is. The motor's soft limit won't drive it below where it thinks the bottom is.">
        {arm(MIN, '#34373d')}
        {arm(thinks, INK, true)}
        {arm(at, phase === 'done' ? GREEN : phase === 'stuck' ? ORANGE : '#3987e5')}
        <circle cx="120" cy="140" r="7" fill="#26282c" stroke={INK} strokeWidth="2" />
        <Text x={6} y={16} text={`really ${at.toFixed(0)}°, motor thinks ${thinks.toFixed(0)}°`} bold color="#fff" />
        <Text x={230} y={150} text="the bottom" color={INK} />
      </svg>
      <div className={s.controls}>
        <button
          type="button"
          onClick={() => {
            setAt(START);
            setThinks(claim ? MAX : MIN);
            setPhase('down');
          }}
        >
          Home
        </button>
      </div>
      <Say>{phase === 'off' ? 'At power-on the motor thinks it’s at 0°, the bottom, wherever the arm really is.' : phase === 'stuck' ? 'The motor thinks it’s already at the bottom, so its soft limit won’t drive down. It never stalls, and homing never ends.' : phase === 'done' ? 'Down against the stop, it stalls. Now that spot is called the bottom.' : 'Driving down at −6 V.'}</Say>
    </Frame>
  );
}
