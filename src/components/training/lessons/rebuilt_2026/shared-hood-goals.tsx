import { useState, type JSX } from 'react';
import { BLUE, DIM, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useCalm, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import { Launcher } from '../horse/shooter';
import s from '../lessons.module.css';

const VOLTS = 1;
const ANGLE = 20;
/** Two goals are stored, and the state says which one counts. Storing a goal without switching does nothing. */
export function TwoGoals(): JSX.Element {
  const [state, setState] = useState<'volts' | 'position'>('volts');
  const [goal, setGoal] = useState({ volts: 0, position: 0 });
  const [also, setAlso] = useState(false);
  const [last, setLast] = useState<'volts' | 'position'>();
  const [hood, setHood] = useState(0);
  const to = state === 'position' ? goal.position : goal.volts ? 38 : hood;
  const box = useFrames((dt) => hood !== to && setHood(toward(hood, to, dt * (state === 'position' ? 50 : 12))));
  const at = useCalm() ? to : hood;
  const press = (of: 'volts' | 'position', value: number) => {
    setGoal({ ...goal, [of]: value });
    setLast(of);
    if (also) setState(of);
  };
  const card = (x: number, of: 'volts' | 'position', name: string, value: string) => (
    <g>
      <rect x={x} y="6" width="96" height="46" rx="7" fill={state === of ? '#1c3f6b' : '#26282c'} stroke={state === of ? BLUE : DIM} strokeWidth="2.5" />
      <Text x={x + 48} y={24} text={name} middle />
      <Text x={x + 48} y={43} text={value} middle bold color="#fff" />
      <path d={`M${x + 48} 54V74`} stroke={state === of ? BLUE : DIM} strokeWidth={state === of ? 4 : 2} strokeDasharray={state === of ? undefined : '3 5'} />
      {state !== of && <path d={`M${x + 41} 58l14 12m0 -12l-14 12`} stroke={ORANGE} strokeWidth="2.5" />}
    </g>
  );
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="Two stored goals, a voltage and an angle, and the hood. Only the goal that matches the hood's state is connected to the hood.">
        {card(54, 'volts', 'voltage goal', `${goal.volts} V`)}
        {card(180, 'position', 'position goal', `${goal.position}°`)}
        <Text x={165} y={92} text={state === 'volts' ? 'state: OPEN_LOOP_VOLTAGE' : 'state: CLOSED_LOOP_POSITION'} middle bold color="#86b6ef" />
        <g transform="translate(150 166) scale(.8)">
          <Launcher hood={at} aim />
        </g>
        <Text x={236} y={170} text={`hood: ${at.toFixed(0)}°`} bold color="#fff" />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => press('position', goal.position === ANGLE ? 8 : ANGLE)}>
          Set position {goal.position === ANGLE ? 8 : ANGLE}°
        </button>
        <button type="button" onClick={() => press('volts', goal.volts ? 0 : VOLTS)}>
          Set {goal.volts ? 0 : VOLTS} V
        </button>
      </div>
      <div className={s.controls}>
        <Check label="Also switch the state" on={also} set={setAlso} />
      </div>
      <Say>{!last ? 'The hood has two goals. Its state says which one it listens to.' : last !== state ? 'The new goal is saved, but the hood is in the other state, so it never looks at it.' : state === 'position' ? 'The hood goes to the angle and holds it.' : goal.volts ? 'A steady push. It doesn’t stop at any angle, only at the end.' : 'No push at all.'}</Say>
    </Frame>
  );
}
