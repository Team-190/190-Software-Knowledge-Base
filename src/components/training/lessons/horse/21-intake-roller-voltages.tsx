import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, INK, Text } from '../../figure/art';
import { Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Bar, Motor } from './intake';

type State = 'INTAKE' | 'EXTAKE' | 'IDLE' | 'STOP';
/** The voltages already in V3_HorseIntakeConstants. */
const VOLTS: Record<State, number> = { INTAKE: 11, EXTAKE: -12, IDLE: 5, STOP: 0 };
const SAY: Record<State, string> = {
  INTAKE: 'Pull fuel in, almost as hard as the motors can.',
  EXTAKE: 'A negative voltage turns the rollers backward and spits fuel out.',
  IDLE: 'Turn gently, so fuel that’s already in doesn’t fall out.',
  STOP: 'Zero volts. Nothing turns.',
};
const X = (v: number) => 165 + v * 12; // volts along the ruler

/** Look a state up: it leads to one setpoint, which is four numbers, which turn the rollers. */
export function StateLookup(): JSX.Element {
  const [state, setState] = useState<State>('INTAKE');
  const [moved, setMoved] = useState(0);
  const v = VOLTS[state];
  const box = useFrames((dt) => v && setMoved(moved + v * dt * 5));
  return (
    <Frame box={box}>
      <Choice<State> label="Roller state" code options={[['INTAKE', 'INTAKE'], ['EXTAKE', 'EXTAKE'], ['IDLE', 'IDLE'], ['STOP', 'STOP']]} value={state} set={setState} />
      <svg
        viewBox="0 0 330 262"
        className={s.art}
        role="img"
        aria-label="Each state leads to one setpoint, drawn as a ruler from a minimum of -12 volts to a maximum of 12 volts with a mark every 1 volt step. INTAKE starts at 11 volts, EXTAKE at -12, IDLE at 5 and STOP at 0. Below, the intake roller, with a motor on each end, and the kicker behind it, seen from above, turn at that voltage: positive pulls fuel into the robot, negative pushes it out."
      >
        <path d={`M${X(-12)} 46H${X(12)}`} stroke={INK} strokeWidth="2" />
        {Array.from({ length: 25 }, (_, i) => (
          <path key={i} d={`M${X(i - 12)} ${i % 12 ? 42 : 36}V${i % 12 ? 50 : 56}`} stroke={i % 12 ? DIM : INK} strokeWidth="1.5" />
        ))}
        <Text x={X(-12) - 16} y={72} text="min −12 V" />
        <Text x={165} y={72} text="0" middle />
        <Text x={X(12) + 16} y={72} text="max 12 V" end />
        <path d={`M${X(-5)} 46H${X(-4)}`} stroke={FUEL} strokeWidth="5" />
        <Text x={X(-4.5)} y={92} text="one step: 1 V" middle />
        <path d={`M${X(-4.5)} 54V80`} stroke={FUEL} strokeWidth="1.5" />
        <path d={`M${X(v)} 38l-8 -12h16z`} fill={BLUE} />
        <Text x={Math.max(48, Math.min(282, X(v)))} y={18} text={`starts at ${v} V`} middle bold />

        {/* From above: outside at the top, robot at the bottom */}
        <Text x={4} y={120} text="Floor outside" />
        <Text x={4} y={256} text="Inside the robot" />
        <path d="M36 172V232M294 172V232" stroke={INK} strokeWidth="3" />
        {[0, 1, 2].map((i) => {
          const y = 108 + ((((i * 48 + moved) % 144) + 144) % 144);
          return <circle key={i} cx={[112, 215, 165][i]} cy={y} r="9" fill={FUEL} opacity={Math.min(1, (y - 108) / 12, (252 - y) / 12)} />;
        })}
        <Bar id="look-i" x={44} y={146} w={242} turned={moved} on={v !== 0} />
        <Motor x={25} y={156} name="L" color={v ? BLUE : INK} />
        <Motor x={305} y={156} name="R" color={v ? BLUE : INK} />
        <Bar id="look-k" x={44} y={206} w={242} turned={moved} on={v !== 0} />
        <Text x={165} y={160} text="Intake roller" middle bold />
        <Text x={165} y={220} text="Kicker" middle bold />
        {v !== 0 && <Arrow from={[312, v > 0 ? 178 : 222]} to={[312, v > 0 ? 222 : 178]} color={BLUE} />}
      </svg>
      <p className={s.say} aria-live="polite">
        {SAY[state]}
      </p>
    </Frame>
  );
}
