import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

type How = 'absolute' | 'since';
const START = 137; // where the roller happened to be when the toggle started, in radians
const TURN = 10;

/** "Turned back 10 radians" is measured from where the roller was when the toggle started, not from zero. */
export function SinceTheStart(): JSX.Element {
  const [how, setHow] = useState<How>('absolute');
  const [now, setNow] = useState(START);
  const turned = START - now;
  const says = how === 'since' ? now <= START - TURN : now <= -TURN;
  const really = turned >= TURN;
  const X = (r: number) => 30 + (r - 100) * 6.5;
  return (
    <Frame>
      <Choice<How> label="Done when" code options={[['absolute', 'position <= -radians'], ['since', 'position <= start - radians']]} value={how} set={setHow} />
      <svg viewBox="0 0 330 110" className={s.art} role="img" aria-label="A number line of the roller's position. The toggle starts at 137 radians and must turn back 10. A light shows whether the code thinks it has.">
        <path d={`M${X(100)} 60H${X(144)}`} stroke={INK} strokeWidth="2" />
        {[100, 110, 120, 130, 140].map((r) => (
          <g key={r}>
            <path d={`M${X(r)} 54v12`} stroke={INK} />
            <Text x={X(r)} y={84} text={`${r}`} middle />
          </g>
        ))}
        <path d={`M${X(START)} 40V70`} stroke={INK} strokeWidth="2" strokeDasharray="3 3" />
        <Text x={X(START)} y={34} text="start" middle />
        <path d={`M${X(START - TURN)} 40V70`} stroke={GREEN} strokeWidth="3" />
        <Text x={X(START - TURN)} y={34} text="10 back" middle color={GREEN} />
        <circle cx={X(now)} cy={60} r="8" fill="#fff" />
        <circle cx="300" cy="100" r="7" fill={says ? (really ? GREEN : ORANGE) : '#34373d'} stroke="#fff" strokeWidth="1.5" />
        <Text x={288} y={104} text="done?" end color="#fff" />
      </svg>
      <Slide name="Roller" min={100} max={START} value={now} set={setNow} says={`${now} rad`} />
      <Say>{how === 'absolute' ? (really ? `It has turned back ${turned} radians, but the position is ${now}, nowhere near −10. It would never stop.` : 'The roller has turned many times since power-on, so its position could be anything.') : says ? 'Ten radians back from where it started: done.' : 'Not far enough back yet.'}</Say>
    </Frame>
  );
}
