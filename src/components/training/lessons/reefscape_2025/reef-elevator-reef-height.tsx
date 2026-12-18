import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Lift } from './elevator';

type Level = 'L1' | 'L2' | 'L3' | 'L4' | 'ALGAE_MID' | 'CORAL_INTAKE';
/** Each robot's column of ElevatorPositions, in meters: StackUp, Redundancy, Poot. */
const ROWS: Record<Level, [string, number, number, number]> = {
  L1: ['L1', 0.113, 0.113, 0.883],
  L2: ['L2', 0.373, 0.373, 0.318],
  L3: ['L3', 0.786, 0.786, 0.721],
  L4: ['L4', 1.399, 1.399, 1.27],
  ALGAE_MID: ['ALGAE_MID', 0.707, 0.707, 1.2],
  CORAL_INTAKE: ['CORAL_INTAKE', 0, 0, 0.885],
};
const ROBOTS = ['StackUp', 'Redundancy', 'Poot'];

/** The operator picks a level. One map turns it into a named height, and the name holds a height for each robot. */
export function LevelToHeight({ robot }: { /** 1, 2 or 3: which column is this robot's. */ robot: 1 | 2 | 3 }): JSX.Element {
  const [level, setLevel] = useState<Level>('L2');
  const [name, ...heights] = ROWS[level];
  const meters = heights[robot - 1];
  return (
    <Frame>
      <Choice<Level> label="Level the operator picks" options={(Object.keys(ROWS) as Level[]).map((l) => [l, l === 'ALGAE_MID' ? 'Algae' : l === 'CORAL_INTAKE' ? 'Intake' : l])} value={level} set={setLevel} />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label={`The operator's choice, ReefState.${level}, goes through the map to ElevatorPositions.${name}. That holds one height for each robot; ${ROBOTS[robot - 1]}'s is ${meters.toFixed(2)} meters.`}>
        <Text x={8} y={22} text="ReefState" color={INK} />
        <Text x={8} y={40} text={level} bold color="#fff" />
        <path d="M8 52H100" stroke={BLUE} strokeWidth="2" />
        <Text x={8} y={70} text="the map" color={BLUE} />
        <Text x={8} y={96} text="ElevatorPositions" color={INK} />
        <Text x={8} y={114} text={name} bold color="#fff" />
        {ROBOTS.map((r, i) => (
          <g key={r} opacity={i === robot - 1 ? 1 : 0.4}>
            <Text x={8} y={140 + i * 18} text={r} color={i === robot - 1 ? GREEN : DIM} bold={i === robot - 1} />
            <Text x={150} y={140 + i * 18} text={`${heights[i].toFixed(2)} m`} end color={i === robot - 1 ? '#fff' : DIM} bold={i === robot - 1} />
          </g>
        ))}
        <Lift x={250} floor={190} top={180} at={meters * 112} label={`${meters.toFixed(2)} m`} color={GREEN} />
      </svg>
      <Say>{level === 'CORAL_INTAKE' && robot === 3 ? 'Poot takes coral from its intake high up, so its intake height isn’t zero.' : `The same name means a different height on each robot. ${ROBOTS[robot - 1]} only reads its own column.`}</Say>
    </Frame>
  );
}
