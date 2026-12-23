import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

type Where = 'real' | 'sim';
const WHAT: Record<Where, { factory: string; under: string; say: string }> = {
  real: { factory: 'MotorIOTalonFX.FACTORY', under: 'a TalonFX on the CAN bus', say: 'On the robot, the factory makes a motor that talks to the real TalonFX. The gearbox and the robot do the physics.' },
  sim: { factory: 'MotorIOSim.factory(Climber.simMechanism(...))', under: 'a physics model of the arm', say: 'In the simulator, nothing is plugged in. The factory needs a model of what the motor turns, so the arm can swing as if it were real.' },
};

/** The climber's code is the same in both places. Only the motor factory changes. */
export function SameArmTwoFactories(): JSX.Element {
  const [where, setWhere] = useState<Where>('sim');
  const [goal, setGoal] = useState(60);
  const w = WHAT[where];
  const a = (goal * Math.PI) / 180;
  return (
    <Frame>
      <Choice<Where> label="Running on" options={[['real', 'The robot'], ['sim', 'The simulator']]} value={where} set={setWhere} />
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="The climber arm, the Climber code above it, and below it the motor the factory made: a real TalonFX, or a physics model in the simulator.">
        <rect x="8" y="10" width="150" height="34" rx="6" fill="#26282c" stroke={INK} />
        <Text x={83} y={32} text="Climber (same code)" middle bold />
        <rect x="8" y="112" width="150" height="38" rx="6" fill="#26282c" stroke={where === 'sim' ? GREEN : BLUE} strokeWidth="2" />
        <Text x={83} y={136} text={w.under} middle color={where === 'sim' ? '#9be3c0' : '#86b6ef'} />
        <path d="M83 44V112" stroke={DIM} strokeDasharray="4 4" />
        <Text x={92} y={82} text={w.factory.length > 24 ? 'MotorIOSim.factory(…)' : w.factory} color={DIM} />
        <circle cx="250" cy="120" r="7" fill={BLUE} />
        <path d={`M250 120L${250 + 70 * Math.cos(a)} ${120 - 70 * Math.sin(a)}`} stroke={BLUE} strokeWidth="7" strokeLinecap="round" />
      </svg>
      <Slide name="Goal" min={0} max={110} value={goal} set={setGoal} says={`${goal}°`} />
      <Say>{w.say}</Say>
    </Frame>
  );
}
