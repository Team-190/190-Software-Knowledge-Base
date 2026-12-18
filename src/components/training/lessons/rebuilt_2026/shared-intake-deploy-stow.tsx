import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useCalm, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from './fourbar';

/** Deploying writes down two things. The rollers read one, and the linkage reads the other. */
export function TwoNotes(): JSX.Element {
  const [sign, setSign] = useState(true);
  const [goal, setGoal] = useState(true);
  const [out, setOut] = useState({ state: false, linkage: false });
  const [is, setIs] = useState(IN);
  const [spin, setSpin] = useState(0);
  const end = out.linkage ? DOWN : IN;
  const spitting = !out.state && is !== end;
  const box = useFrames((dt) => {
    if (is !== end) setIs(toward(is, end, dt * 130));
    if (out.state || spitting) setSpin((a) => (a + (out.state ? 240 : -180) * dt) % 360);
  });
  const position = useCalm() ? end : is;
  const press = (on: boolean) => setOut({ state: sign ? on : out.state, linkage: goal ? on : out.linkage });
  const note = (x: number, who: string, says: string, on: boolean) => (
    <g>
      <rect x={x} y="4" width="150" height="40" rx="7" fill="#26282c" stroke={on ? BLUE : '#7c7f86'} strokeWidth="2.5" />
      <Text x={x + 75} y={19} text={who} middle />
      <Text x={x + 75} y={36} text={says} middle bold color="#fff" />
    </g>
  );
  const apart = out.state !== out.linkage;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 232" className={s.art} role="img" aria-label="Two notes: the intake state, which the rollers read, and the linkage's goal. The buttons change only the ticked ones. If only one changes, the intake stays in with its rollers spinning, or swings out without pulling anything in.">
        {note(8, 'state (rollers read it)', out.state ? 'INTAKE' : 'STOW', out.state)}
        {note(172, 'linkage goal', out.linkage ? 'out' : 'in', out.linkage)}
        <g transform="translate(0 42)">
          <Linkage position={position} rollers={out.state ? 'in' : spitting ? 'out' : 'off'} spin={spin} />
        </g>
        <Text x={6} y={64} text={apart ? 'they disagree' : 'they agree'} bold color={apart ? ORANGE : GREEN} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => press(true)}>
          deploy()
        </button>
        <button type="button" onClick={() => press(false)}>
          stow()
        </button>
      </div>
      <div className={s.controls}>
        <Check label="Change the state" on={sign} set={setSign} />
        <Check label="Change the linkage’s goal" on={goal} set={setGoal} />
      </div>
      <Say>{!apart ? (out.state ? 'Out, and pulling fuel in.' : 'In, and stopped. Now untick one and deploy again.') : out.state ? 'The rollers spin, but the intake never left the robot.' : 'It swings out, but the code still thinks it’s stowed, so it never pulls fuel in.'}</Say>
    </Frame>
  );
}
