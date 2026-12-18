import { useState, type JSX } from 'react';
import { DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Timeline } from '../timeline';

const SECONDS = 5;
const PRESS = 1;
const READY = 2.4;
const DONE = 4;
/** Lights stay how you left them. If nobody turns them off, they lie after the shot. */
export function LightsThatLie(): JSX.Element {
  const [t, setT] = useState(1.6);
  const [off, setOff] = useState(false);
  const want = t >= PRESS && t < DONE;
  const ready = t >= READY && t < DONE;
  const prep = want || (!off && t >= DONE);
  const shoot = ready || (!off && t >= DONE);
  const lie = !want && prep;
  const light = (x: number, name: string, on: boolean, color: string) => (
    <g>
      <rect x={x} y="6" width="156" height="36" rx="8" fill={on ? color : '#26282c'} fillOpacity={on ? 0.5 : 1} stroke={on ? color : DIM} strokeWidth="2.5" />
      <Text x={x + 78} y={29} text={name} middle bold color={on ? '#fff' : DIM} />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 48" className={s.art} role="img" aria-label="Two lights, prepping and shooting">
        {light(4, 'prepping', prep, ORANGE)}
        {light(170, 'shooting', shoot, GREEN)}
      </svg>
      <Timeline
        aria-label="One shot. The goal becomes SCORE, then the shooter gets ready, then the goal goes back to STOW."
        seconds={SECONDS}
        now={t}
        rows={[
          { name: 'Goal', bars: [{ from: 0, to: PRESS, text: 'STOW', idle: true }, { from: PRESS, to: DONE, text: 'SCORE' }, { from: DONE, to: SECONDS, text: 'STOW', idle: true }] },
          { name: 'At goal?', bars: [{ from: PRESS, to: READY, text: 'not yet', idle: true }, { from: READY, to: DONE, text: 'ready', color: GREEN }] },
        ]}
      />
      <Slide name="Time" min={0} max={SECONDS} step={0.1} value={t} set={setT} says={`${t.toFixed(1)} s`} />
      <div className={s.controls}>
        <Check label="Turn them off when it isn’t shooting" on={off} set={setOff} />
      </div>
      <Say>{lie ? 'The shot is over, but both lights are still on. The driver thinks it’s still shooting!' : ready ? 'Both are on: it’s shooting.' : want ? 'Getting ready. The driver knows to wait.' : t >= DONE ? 'Both off, like they should be.' : 'Nothing to say yet. Slide the time.'}</Say>
    </Frame>
  );
}
