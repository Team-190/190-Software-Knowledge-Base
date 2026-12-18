import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Hold } from '../horse/pad';
import s from '../lessons.module.css';

/** One command, two jobs: one when it starts, one when it ends. Forget the second and the override never lets go. */
export function StartAndEnd(): JSX.Element {
  const [held, setHeld] = useState(false);
  const [flag, setFlag] = useState(false);
  const [ends, setEnds] = useState(true);
  const [times, setTimes] = useState(0);
  const press = (on: boolean) => {
    if (on === held) return;
    setHeld(on);
    if (on) {
      setFlag(true);
      setTimes(times + 1);
    } else if (ends) setFlag(false);
  };
  const job = (x: number, when: string, what: string, on: boolean, off?: boolean) => (
    <g opacity={off ? 0.35 : 1}>
      <rect x={x} y="26" width="104" height="44" rx="7" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth="2" strokeDasharray={off ? '5 4' : undefined} />
      <Text x={x + 52} y={44} text={when} middle bold color="#fff" />
      <Text x={x + 52} y={60} text={off ? 'nothing' : what} middle />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 156" className={s.art} role="img" aria-label="A line from pressing the button to letting go. The start job runs once at the press and turns the flag on. The end job runs once at the release and turns the flag off. Below, the flag decides whether the roller listens to the operator or to its normal setpoint.">
        <Text x={60} y={16} text="pressed" middle color={held || times ? '#fff' : INK} />
        <Text x={270} y={16} text="let go" middle color={!held && times ? '#fff' : INK} />
        {job(8, 'start', 'flag on', held)}
        {job(218, 'end', 'flag off', !held && times > 0 && ends, !ends)}
        <path d="M116 48H214" stroke={held ? BLUE : DIM} strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" />
        <Text x={165} y={38} text={held ? 'waiting…' : ''} middle />
        <rect x="8" y="92" width="314" height="52" rx="8" fill="#26282c" stroke={flag ? ORANGE : GREEN} strokeWidth="2.5" />
        <Text x={165} y={112} text={`overrideRollerFloor = ${flag}`} middle bold color="#fff" />
        <Text x={165} y={131} text={flag ? 'the floor does what the operator said' : 'the floor gets its normal voltage'} middle color={flag ? ORANGE : '#9be3c0'} />
      </svg>
      <div className={s.controls}>
        <Hold on={held} set={press}>
          Hold to override
        </Hold>
        <Check label="Write the end job" on={ends} set={setEnds} />
      </div>
      <Say>{held ? 'The start job ran once. Now the command just waits for you to let go.' : flag ? 'You let go, but the flag is still on. From now on, nothing else can move the floor.' : times ? 'The end job cleaned up. Now untick it, and try again.' : 'Hold the button, then let go.'}</Say>
    </Frame>
  );
}
