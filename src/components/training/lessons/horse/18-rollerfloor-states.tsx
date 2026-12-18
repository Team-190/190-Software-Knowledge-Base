import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, INK, Text } from '../../figure/art';
import { useFields } from '../../simulator/Bench';
import { Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

type State = 'RUN' | 'OVERRIDE' | 'STOP';
const RUN_VOLTS = 12;
const SPEED = 7; // drawing units per second for each volt
const START = [58, 90, 122, 154, 186];
const WHEEL: [number, number] = [262, 104];
const R = 32; // how far a ball's center stays from the wheel's while it's squeezed past
const TURN_IN = 231; // where a ball leaves the floor and meets the wheel
const ARC = (R * 95 * Math.PI) / 180;

/** Where a ball is after the floor has carried it to `x`: on the floor, around the wheel, in the air, or off the back. */
function place(x: number): [number, number] {
  if (x < 30) return [x, 131 + Math.min(38, (30 - x) ** 2 / 9)];
  if (x <= TURN_IN) return [x, 131];
  const d = x - TURN_IN;
  const a = ((135 + 95 * Math.min(1, d / ARC)) * Math.PI) / 180;
  const fly = Math.max(0, d - ARC) * 5;
  return [WHEEL[0] + R * Math.cos(a) - fly * Math.sin(a), WHEEL[1] + R * Math.sin(a) + fly * Math.cos(a)];
}

const SAY: Record<State, string> = {
  RUN: 'Shooting. The floor runs at its normal voltage, and the shooter knows fuel is coming.',
  OVERRIDE: 'The operator is in charge. The floor runs at the operator’s voltage, and the shooter isn’t told.',
  STOP: 'The floor is still. Both voltages are remembered for next time.',
};

/** The hopper, roller floor and shooter cut open. Switch states and see what the fuel does, and what the shooter is told. */
export function FloorStates(): JSX.Element {
  const [state, setState] = useState<State>('STOP');
  const { values, boxes } = useFields({ volts: { label: 'Operator’s voltage', start: -6, min: -12, max: 12, step: 1, unit: 'V' } });
  const [moved, setMoved] = useState(0);
  const [fresh, setFresh] = useState(1); // seconds since the hopper was refilled
  const volts = state === 'RUN' ? RUN_VOLTS : state === 'OVERRIDE' ? values.volts : 0;
  const box = useFrames((dt) => {
    if (fresh < 1) setFresh(fresh + dt);
    if (!volts) return;
    const next = moved + volts * SPEED * dt;
    const empty = next > 270 || next < -230;
    setMoved(empty ? 0 : next);
    if (empty) setFresh(0);
  });
  const told = state === 'RUN';
  const spin = (moved * 57.3) / 7;
  return (
    <Frame box={box}>
      <Choice<State> label="State" code options={[['RUN', 'RUN'], ['OVERRIDE', 'OVERRIDE'], ['STOP', 'STOP']]} value={state} set={setState} />
      <svg
        viewBox="0 0 330 204"
        className={s.art}
        role="img"
        aria-label="The robot cut open from the side: fuel sits on the roller floor, with the shooter at the right end. RUN carries fuel into the shooter at the normal 12 volts, and the hopper running light on the shooter is on. OVERRIDE moves the floor at whatever voltage the operator picked, forward or backward, with the light off. STOP: nothing moves and the light is off."
      >
        <Text x={122} y={16} text="Hopper" middle bold />
        <path d="M24 28L40 114M220 28L204 114" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        {/* The floor: rollers that all turn the same way */}
        <g stroke={volts ? BLUE : INK} strokeWidth="2" fill="#26282c">
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`translate(${38 + i * 16} 148) rotate(${spin})`}>
              <circle r="7" />
              <path d="M0 0V-6" />
            </g>
          ))}
        </g>
        <path d="M0 200H330" stroke={DIM} strokeWidth="1.5" />
        {/* Shooter: always spinning here, so the floor is the only thing that changes */}
        <path d="M262 104V166" stroke={INK} strokeWidth="3" />
        <circle cx={WHEEL[0]} cy={WHEEL[1]} r="22" fill="#26282c" stroke={INK} strokeWidth="3" />
        <path d="M222 96A43 43 0 0 1 234 71" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <Text x={262} y={108} text="Shooter" middle />
        {START.map((x) => {
          const [bx, by] = place(x + moved);
          const drop = Math.max(0, 1 - fresh / 0.35);
          return <circle key={x} cx={bx} cy={by - drop * 50} r="9" fill={FUEL} opacity={bx < 4 ? 0 : 1 - drop} />;
        })}
        {volts !== 0 && <Arrow from={volts > 0 ? [96, 174] : [148, 174]} to={volts > 0 ? [148, 174] : [96, 174]} color={BLUE} />}
        <Text x={122} y={194} text={`Floor: ${volts} V`} middle bold />
        {/* What the shooter is told */}
        {told && <circle cx="262" cy="166" r="13" fill="#2fa873" opacity="0.35" />}
        <circle cx="262" cy="166" r="8" fill={told ? '#3fd08f' : '#26282c'} stroke={told ? '#b8f5d8' : DIM} strokeWidth="2" />
        <Text x={326} y={192} text={`Hopper running: ${told ? 'yes' : 'no'}`} end bold />
      </svg>
      <p className={s.say} aria-live="polite">
        {SAY[state]}
      </p>
      <div>{boxes}</div>
    </Frame>
  );
}
