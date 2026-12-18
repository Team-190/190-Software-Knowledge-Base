import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Goal = 'CORAL_INTAKE' | 'STOP' | 'SCORE_CORAL' | 'SCORE_ALGAE';
const VOLTS: Record<Goal, number> = { CORAL_INTAKE: -12, STOP: 0, SCORE_CORAL: 7.5, SCORE_ALGAE: 12 };

/** Four rules, asked in order. The first that fits sets the roller. */
export function FirstRuleThatFits(): JSX.Element {
  const [goal, setGoal] = useState<Goal>('STOP');
  const [algae, setAlgae] = useState(true);
  const [coral, setCoral] = useState(false);
  const rules = [
    { when: 'Scoring algae', fits: goal === 'SCORE_ALGAE', volts: VOLTS.SCORE_ALGAE, does: 'run SCORE_ALGAE' },
    { when: 'Holding algae, and intaking or stopped', fits: algae && ['CORAL_INTAKE', 'STOP'].includes(goal), volts: -12, does: 'hold it hard' },
    { when: 'Holding coral', fits: coral, volts: -1, does: 'hold it gently' },
    { when: 'Anything else', fits: true, volts: VOLTS[goal], does: 'run the goal' },
  ];
  const win = rules.findIndex((r) => r.fits);
  return (
    <Frame>
      <Choice<Goal> label="Roller goal" code options={[['CORAL_INTAKE', 'CORAL_INTAKE'], ['STOP', 'STOP'], ['SCORE_CORAL', 'SCORE_CORAL'], ['SCORE_ALGAE', 'SCORE_ALGAE']]} value={goal} set={setGoal} />
      <div className={s.controls}>
        <Check label="Has algae" on={algae} set={setAlgae} />
        <Check label="Has coral" on={coral} set={setCoral} />
      </div>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="Four rules for the manipulator's roller, checked from the top. The first one that fits is lit and sets the voltage.">
        {rules.map((r, i) => (
          <g key={i} opacity={i > win ? 0.4 : 1}>
            <rect x="4" y={6 + i * 54} width="322" height="46" rx="7" fill={i === win ? '#1c3f6b' : '#26282c'} stroke={i === win ? BLUE : DIM} strokeWidth={i === win ? 3 : 2} />
            <Text x={14} y={25 + i * 54} text={r.when} bold color="#fff" />
            <Text x={14} y={42 + i * 54} text={r.does} color={INK} />
            <Text x={316} y={25 + i * 54} text={i === win ? `${r.volts} V` : i < win ? 'no' : ''} end bold={i === win} color={i === win ? ORANGE : INK} />
          </g>
        ))}
      </svg>
      <Say>{win === 0 ? 'Scoring algae beats everything, even holding it.' : win === 1 ? 'Holding algae: grip it hard, whatever the goal was going to do.' : win === 2 ? 'Holding coral: a gentle grip, so it doesn’t slip out.' : 'Nothing to hold: run the goal.'}</Say>
    </Frame>
  );
}
