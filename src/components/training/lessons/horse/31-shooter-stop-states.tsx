import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { toward } from './intake';
import { Launcher } from './shooter';

type State = 'SCORE' | 'STOW' | 'ZERO' | 'STOP';
const HOOD: Record<State, number> = { SCORE: 18, STOW: 0.5, ZERO: 0, STOP: 0 };
const SAY: Record<State, string> = {
  SCORE: 'Shooting. Now pick a state to stop in, and watch both parts.',
  STOW: 'The hood rests half a degree up, the lowest angle its constants allow. The wheel gets no power, and coasts.',
  ZERO: 'The hood goes all the way to 0. The wheel gets no power, and coasts.',
  STOP: 'The same as ZERO: the hood goes to 0, and the wheel coasts.',
};

/** Three ways to stop. The wheel does the same thing in all of them; the hood is half a degree different. */
export function StopStates(): JSX.Element {
  const [state, setState] = useState<State>('SCORE');
  const [hood, setHood] = useState(HOOD.SCORE);
  const [speed, setSpeed] = useState(1);
  const [turn, setTurn] = useState(0);
  const box = useFrames((dt) => {
    setTurn((turn + speed * dt * 420) % 360);
    const want = state === 'SCORE' ? 1 : 0;
    if (speed !== want) setSpeed(want ? toward(speed, 1, dt * 1.2) : speed < 0.01 ? 0 : speed * Math.exp(-dt * 0.9));
    if (hood !== HOOD[state]) setHood(toward(hood, HOOD[state], dt * (hood < 1.5 && HOOD[state] < 1.5 ? 0.6 : 22)));
  });
  const choose = (to: State) => {
    setState(to);
    if (!calm()) return;
    setHood(HOOD[to]);
    setSpeed(to === 'SCORE' ? 1 : 0);
  };
  const edge = 92 - Math.min(2.6, hood) * 44;
  return (
    <Frame box={box}>
      <Choice<State> label="Shooter state" code options={[['SCORE', 'SCORE'], ['STOW', 'STOW'], ['ZERO', 'ZERO'], ['STOP', 'STOP']]} value={state} set={choose} />
      <svg
        viewBox="0 0 330 176"
        className={s.art}
        role="img"
        aria-label="The shooter from the side: a wheel under a curved hood. Next to it, a magnifying glass on the hood's angle. In STOW the hood rests at half a degree. In ZERO and STOP it goes to 0. In all three, the wheel gets no power and coasts until it stops."
      >
        <g transform="translate(74 92)">
          <Launcher hood={hood} turn={turn} aim={state === 'SCORE'} lit={state === 'SCORE'} />
        </g>
        <Text x={74} y={172} text={state === 'SCORE' ? 'Wheel: powered' : speed > 0 ? 'Wheel: coasting' : 'Wheel: stopped'} middle bold />
        <clipPath id="stop-lens">
          <circle cx="246" cy="78" r="62" />
        </clipPath>
        <circle cx="246" cy="78" r="62" fill="#26282c" />
        <g clipPath="url(#stop-lens)">
          <path d="M180 92H320" stroke={INK} strokeWidth="2" />
          <path d="M180 70H320" stroke={DIM} strokeWidth="2" strokeDasharray="4 4" />
          <rect x="222" y={edge - 120} width="90" height="120" fill="#8fbcf2" opacity="0.85" />
          <path d={`M222 ${edge}H312`} stroke={BLUE} strokeWidth="4" />
        </g>
        {hood > 1.9 && <Text x={252} y={44} text="above ↑" middle />}
        <circle cx="246" cy="78" r="62" fill="none" stroke={INK} strokeWidth="3" />
        <Text x={216} y={107} text="0°" end bold />
        <Text x={216} y={65} text="0.5°" end bold />
        <Text x={246} y={160} text={`Hood, close up: ${hood.toFixed(1)}°`} middle bold />
      </svg>
      <p className={s.say} aria-live="polite">
        {SAY[state]}
      </p>
    </Frame>
  );
}
