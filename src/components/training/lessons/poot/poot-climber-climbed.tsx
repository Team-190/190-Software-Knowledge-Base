import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const CLIMBED = -400;
type Sign = '<=' | '>=';

/** Poot's winch counts down as it winds. "Past the line" means below it. */
export function CountsDown(): JSX.Element {
  const [at, setAt] = useState(-10);
  const [sign, setSign] = useState<Sign>('>=');
  const says = sign === '<=' ? at <= CLIMBED : at >= CLIMBED;
  const really = at <= CLIMBED;
  const X = (r: number) => 300 + (r / 450) * 280;
  return (
    <Frame>
      <Choice<Sign> label="Compare with" code options={[['>=', 'position >= CLIMBED'], ['<=', 'position <= CLIMBED']]} value={sign} set={setSign} />
      <svg viewBox="0 0 330 110" className={s.art} role="img" aria-label="A number line of the winch's position, from 0 down to minus 450 radians. Climbed is at minus 400. The marker shows where the winch is now, and a light says whether the code thinks it has climbed.">
        <path d={`M${X(-450)} 60H${X(0)}`} stroke={INK} strokeWidth="2" />
        {[0, -100, -200, -300, -400].map((r) => (
          <g key={r}>
            <path d={`M${X(r)} 54v12`} stroke={INK} />
            <Text x={X(r)} y={84} text={`${r}`} middle />
          </g>
        ))}
        <path d={`M${X(CLIMBED)} 40V70`} stroke={GREEN} strokeWidth="3" />
        <Text x={X(CLIMBED)} y={34} text="CLIMBED" middle bold color={GREEN} />
        <circle cx={X(at)} cy={60} r="8" fill="#fff" />
        <Text x={X(-40)} y={34} text="start" middle />
        <circle cx="300" cy="100" r="7" fill={says ? (really ? GREEN : ORANGE) : '#34373d'} stroke="#fff" strokeWidth="1.5" />
        <Text x={288} y={104} text="climbed?" end color="#fff" />
      </svg>
      <Slide name="Winch" min={-450} max={0} step={10} value={at} set={setAt} says={`${at} rad`} />
      <Say>{says && !really ? 'It says “climbed” before the robot has even left the floor. Winding makes the number smaller.' : !says && really ? 'Past the line, but it never says so.' : says ? 'Wound past the line: climbed.' : 'Still winding.'}</Say>
    </Frame>
  );
}
