import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Spin, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Goal = 'CORAL_INTAKE' | 'CENTERING' | 'SCORE_CORAL' | 'OUTTAKE' | 'ALGAE_INTAKE';
const VOLTS: Record<Goal, [number, number]> = { CORAL_INTAKE: [-12, -12], CENTERING: [-12, -12], SCORE_CORAL: [0, 6], OUTTAKE: [0, 12], ALGAE_INTAKE: [12, 12] };
const PASS: Goal[] = ['SCORE_CORAL', 'OUTTAKE'];

/** The goal's voltages, except when coral is locked in: then stop, unless the point is to get rid of it. */
export function StopWhenLocked(): JSX.Element {
  const [goal, setGoal] = useState<Goal>('CORAL_INTAKE');
  const [locked, setLocked] = useState(false);
  const stop = locked && !PASS.includes(goal);
  const [inner, outer] = stop ? [0, 0] : VOLTS[goal];
  const roller = (x: number, v: number, name: string) => (
    <g>
      <circle cx={x} cy={80} r="26" fill="#34373d" stroke={INK} strokeWidth="2" />
      {v !== 0 && <Spin x={x} y={80} r={34} back={v > 0} color={v > 0 ? ORANGE : GREEN} />}
      <Text x={x} y={136} text={name} middle />
      <Text x={x} y={154} text={`${v} V`} middle bold color="#fff" />
    </g>
  );
  return (
    <Frame>
      <Choice<Goal> label="Roller goal" code options={[['CORAL_INTAKE', 'CORAL_INTAKE'], ['SCORE_CORAL', 'SCORE_CORAL'], ['OUTTAKE', 'OUTTAKE'], ['ALGAE_INTAKE', 'ALGAE_INTAKE']]} value={goal} set={setGoal} />
      <svg viewBox="0 0 330 168" className={s.art} role="img" aria-label="The intake's inner and outer rollers with their voltages. When coral is locked in, they stop, unless the goal is to score or outtake.">
        {roller(110, inner, 'inner roller')}
        {roller(220, outer, 'outer roller')}
        {locked && <Text x={165} y={20} text="coral locked in" middle bold color={GREEN} />}
      </svg>
      <Check label="Coral is locked in" on={locked} set={setLocked} />
      <Say>{stop ? 'Locked, and the goal isn’t to get rid of it: stop, so the coral isn’t crushed or pushed out.' : locked ? 'Locked, but the point is to push it out, so the goal’s voltages win.' : 'No coral locked: run the goal’s voltages.'}</Say>
    </Frame>
  );
}
