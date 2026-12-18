import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import PositionTuner from '../../simulator/PositionTuner';
import sim from '../../simulator/simulator.module.css';
import { Choice, Frame, Say, Slide, useCalm, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';
import { at, DOWN, IN, joints, Linkage, rad } from './fourbar';

type State = 'IDLE' | 'OPEN_LOOP_VOLTAGE_CONTROL' | 'CLOSED_LOOP_POSITION_CONTROL';

/** Two goals are stored all the time. The state decides which one, if any, reaches the motor. */
export function WhichGoal(): JSX.Element {
  const [state, setState] = useState<State>('IDLE');
  const [volts, setVolts] = useState(2);
  const [angle, setAngle] = useState(100);
  const [is, setIs] = useState(IN);
  const open = state === 'OPEN_LOOP_VOLTAGE_CONTROL';
  const closed = state === 'CLOSED_LOOP_POSITION_CONTROL';
  const end = open ? (volts > 0 ? DOWN : volts < 0 ? IN : is) : closed ? angle : is;
  const box = useFrames((dt) => end !== is && setIs(toward(is, end, dt * (open ? Math.abs(volts) * 30 : 170))));
  const shown = useCalm() ? end : is;
  const wire = (on: boolean) => ({ stroke: on ? BLUE : DIM, strokeWidth: on ? 4 : 2, strokeDasharray: on ? undefined : '3 6', opacity: on ? 1 : 0.6 });
  const goal = (x: number, name: string, value: string, on: boolean) => (
    <g>
      <rect x={x} y="3" width="120" height="38" rx="7" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth="2" />
      <Text x={x + 60} y={18} text={name} middle />
      <Text x={x + 60} y={34} text={value} middle bold color="#fff" />
    </g>
  );
  return (
    <Frame box={box}>
      <Choice<State> label="The linkage's state" code options={[['IDLE', 'IDLE'], ['OPEN_LOOP_VOLTAGE_CONTROL', 'OPEN_LOOP…'], ['CLOSED_LOOP_POSITION_CONTROL', 'CLOSED_LOOP…']]} value={state} set={setState} />
      <svg viewBox="0 0 330 270" className={s.art} role="img" aria-label="Two stored goals, a voltage and an angle, above the four-bar linkage. In open loop, the voltage is wired to the motor. In closed loop, the angle is. In idle, neither is, so the linkage stays where it is.">
        {goal(10, 'voltage goal', `${volts} V`, open)}
        {goal(200, 'position goal', `${angle}°`, closed)}
        <path d="M70 43V62H112V74" fill="none" {...wire(open)} />
        <path d="M260 43V62H124V74" fill="none" {...wire(closed)} />
        <rect x="78" y="74" width="80" height="24" rx="6" fill="#26282c" stroke={open || closed ? BLUE : DIM} strokeWidth="2" />
        <Text x={118} y={90} text="motor" middle bold />
        <g transform="translate(0 82)">
          <Linkage position={shown} />
        </g>
        <Text x={324} y={118} text={`now ${Math.round(shown)}°`} end bold color="#fff" />
      </svg>
      <Slide name="Voltage" min={-4} max={4} value={volts} set={setVolts} says={`${volts} V`} />
      <Slide name="Angle" min={40} max={160} step={5} value={angle} set={setAngle} says={`${angle}°`} />
      <Say>
        {state === 'IDLE'
          ? 'Both goals are stored, but neither goes to the motor. Change them all you like.'
          : open
            ? volts
              ? 'A voltage just pushes. It keeps going until something stops it.'
              : '0 volts: no push at all.'
            : 'A position is a place to go. It drives there and holds.'}
      </Say>
    </Frame>
  );
}

// A practice linkage, not the robot's: heavier and slower, so mistakes are easy to see.
const PLANT = { kS: 0.3, stick: 0.4, kV: 0.03, kA: 0.006, kG: 1.6, lag: 0.06 };
const FROM = 31; // the simulation starts at 0, which is stowed

/** Tune a heavy linkage that gravity pulls in on one side and out on the other. */
export function LinkageTuner(): JSX.Element {
  return (
    <PositionTuner
      it="the linkage"
      title="Tune a practice linkage"
      plant={PLANT}
      unit="°"
      seconds={5}
      goal={(t) => (t >= 0.3 && t < 2.8 ? 130 : 0)}
      stops={[0, 138]}
      show={[-5, 145]}
      gravity={(p) => Math.cos(rad(p + FROM))}
      kG="Gravity pulls this linkage **in** on one side and **out** on the other, so the code multiplies kG by the cosine of its angle. Raise kG until the linkage starts to lift by itself. Then take friction’s share back off: go back 4 steps."
      back={4}
      gains={{ kS: { max: 2, step: 0.1 }, kV: { max: 0.12, step: 0.005 }, kA: { max: 0.03, step: 0.001 }, kG: { max: 4, step: 0.1 }, kP: { max: 2, step: 0.05 }, kI: { max: 2, step: 0.1 }, kD: { max: 0.5, step: 0.01 } }}
      plan={{ speed: { start: 130, max: 400, step: 10 }, acceleration: { start: 500, max: 3000, step: 50 }, jerk: { start: 12000, max: 60000, step: 1000 } }}
      rough={{ speed: 300, acceleration: 400 }}
      good={{ kG: [1.5, 1.8], kS: [0.2, 0.4], kV: [0.025, 0.035], kA: [0.004, 0.008], kP: [0.15, 0.35], kD: [0.06, 0.14] }}
      upset={{ label: 'Load it with fuel', setup: 'Now there’s **fuel** sitting on the intake. kG is too low for the extra weight.', plant: { kG: 2.6 }, low: 'The weight still pulls it well away from the plan.', after: 'It keeps adding up the error, so the linkage runs past its goal and has to come back.' }}
      fast={{ speed: 200, acceleration: 1100 }}
      say={(v) => `${Math.round(v + FROM)}°`}
      draw={(now, _t, fuel) => {
        const j = joints(now.goal + FROM);
        const [x, y] = at(j.b);
        return (
          <svg viewBox="0 20 330 170" className={sim.scene} role="img" aria-label="The practice linkage swinging out and back, with a dashed line where the plan says its crank should be">
            <Linkage position={now.value + FROM} />
            <path d={`M118 100L${x} ${y}`} stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
            {fuel && <Text x={324} y={40} text="extra weight" end color={ORANGE} bold />}
          </svg>
        );
      }}
    />
  );
}
