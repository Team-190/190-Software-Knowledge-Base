import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Launcher } from './shooter';

const TAU = { full: 0.35, low: 0.75 }; // how slowly the wheel speeds up, in seconds
const NEAR = 0.02;
const speed = (t: number, tau: number) => 1 - Math.exp(-t / tau);
const readyAt = (tau: number) => -Math.log(NEAR) * tau;
const APART = 0.35;

/** A wait that starts when the wheel is ready fits any battery. A wait that starts at the button doesn't. */
export function WhenToStartCounting(): JSX.Element {
  const [battery, setBattery] = useState<'full' | 'low'>('full');
  const [wait, setWait] = useState<'timer' | 'ready'>('timer');
  const [t, setT] = useState(0);
  const tau = TAU[battery];
  const ready = readyAt(tau);
  const go = wait === 'timer' ? 2 : ready + 1;
  const end = go + APART * 3 + 0.5;
  const box = useFrames((dt) => t < end && setT(Math.min(end, t + dt)));
  const again = () => setT(calm() ? end : 0);
  const shots = [0, 1, 2].map((i) => go + i * APART).filter((x) => x <= t);
  const good = go >= ready;
  const counting = wait === 'timer' ? t < go : t >= ready && t < go;
  const left = wait === 'ready' && t < ready ? 1 : Math.max(0, go - t);
  const now = speed(t, tau);
  return (
    <Frame box={box}>
      <div className={s.controls}>
        <Choice<'full' | 'low'>
          label="Battery"
          options={[['full', 'Full battery'], ['low', 'Low battery']]}
          value={battery}
          set={(v) => {
            setBattery(v);
            again();
          }}
        />
        <Choice<'timer' | 'ready'>
          label="When to shoot"
          options={[['timer', 'Wait 2 s'], ['ready', 'Wait until ready, then 1 s']]}
          value={wait}
          set={(v) => {
            setWait(v);
            again();
          }}
        />
      </div>
      <svg viewBox="0 0 330 172" className={s.art} role="img" aria-label="A flywheel speeding up beside a countdown. Counting from the button press shoots too early when a low battery makes the wheel slow. Counting from when the wheel is ready always works.">
        <g transform="translate(72 92)">
          <Launcher hood={18} turn={700 * (t - tau * now)} fuel={shots.map((x) => t - x)} />
        </g>
        <Text x={188} y={24} text="Wheel speed" />
        <rect x="188" y="32" width="134" height="18" rx="4" fill="#141516" stroke={DIM} strokeWidth="1.5" />
        <rect x="189" y="33" width={Math.max(0, 132 * now)} height="16" rx="3" fill={t >= ready ? GREEN : BLUE} />
        <Text x={188} y={68} text={t >= ready ? 'ready' : 'not ready yet'} bold color={t >= ready ? '#9be3c0' : INK} />
        <Text x={188} y={96} text={t >= go ? 'Shooting!' : counting ? 'Counting down' : 'Countdown hasn’t started'} />
        <text x="188" y="136" fontSize="36" fontWeight="800" fill={counting ? '#fff' : DIM} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {left.toFixed(1)} s
        </text>
        {t >= go && <Text x={188} y={160} text={good ? 'At full speed ✓' : 'Too slow: falls short'} bold color={good ? '#9be3c0' : ORANGE} />}
      </svg>
      <button type="button" onClick={again}>
        Play again
      </button>
      <p className={s.say} aria-live="polite">
        {wait === 'ready' ? 'The countdown starts when the wheel is ready, however long that takes. Then one more second, to be safe.' : good ? 'A plain 2 seconds is enough here. Now try it with a low battery.' : 'With a low battery, 2 seconds isn’t enough. The clock doesn’t know how fast the wheel is.'}
      </p>
    </Frame>
  );
}
