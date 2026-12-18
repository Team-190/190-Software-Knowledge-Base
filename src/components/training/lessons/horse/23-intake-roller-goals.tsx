import type { JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, INK, ORANGE, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { Motor } from './intake';

const ROWS: [string, string][] = [['INTAKE', '11 V'], ['EXTAKE', '−12 V'], ['IDLE', '5 V'], ['STOP', '0 V']];
const PICK = 2;

function Table({ x, title, color }: { x: number; title: string; color: string }): JSX.Element {
  return (
    <g transform={`translate(${x} 76)`}>
      <Text x={65} y={-6} text={title} middle bold />
      <rect width="130" height="84" rx="5" fill="#26282c" stroke={color} strokeWidth="2" />
      {ROWS.map(([name, volts], i) => (
        <g key={name} transform={`translate(0 ${2 + i * 20})`}>
          {i === PICK && <rect x="2" width="126" height="20" fill={FUEL} opacity="0.35" />}
          <Text x={8} y={14.5} text={name} bold={i === PICK} color={i === PICK ? '#fff' : DIM} />
          <Text x={122} y={14.5} text={volts} end bold={i === PICK} color={i === PICK ? '#fff' : DIM} />
        </g>
      ))}
    </g>
  );
}

/** One state picks the same row in two tables, and the tables feed three motors. */
export function OneStateThreeMotors(): JSX.Element {
  return (
    <Frame caption="One state, two tables, three motors. The intake roller’s two motors always get the same voltage, or they’d fight.">
      <svg
        viewBox="0 0 330 262"
        className={s.art}
        role="img"
        aria-label="At the top, the roller state is IDLE. It picks the IDLE row in two tables: one for the intake roller and one for the kicker. The intake table's voltage goes to two motors, left and right, on the ends of one roller. The kicker table's voltage goes to the kicker's one motor."
      >
        <rect x="100" y="4" width="130" height="30" rx="6" fill={FUEL} opacity="0.35" stroke={FUEL} strokeWidth="2" />
        <Text x={165} y={24} text="state is IDLE" middle bold color="#fff" />
        <Arrow from={[130, 36]} to={[100, 54]} color={INK} />
        <Arrow from={[200, 36]} to={[230, 54]} color={INK} />
        <Table x={14} title="Intake roller" color={BLUE} />
        <Table x={186} title="Kicker" color={ORANGE} />
        <Arrow from={[58, 162]} to={[30, 202]} color={BLUE} />
        <Arrow from={[100, 162]} to={[128, 202]} color={BLUE} />
        <Arrow from={[232, 162]} to={[204, 202]} color={ORANGE} />
        <rect x="41" y="210" width="76" height="20" rx="5" fill="#26282c" stroke={BLUE} strokeWidth="2.5" />
        <rect x="215" y="210" width="97" height="20" rx="5" fill="#26282c" stroke={ORANGE} strokeWidth="2.5" />
        <Motor x={28} y={220} name="L" />
        <Motor x={130} y={220} name="R" />
        <Motor x={202} y={220} color={ORANGE} />
        <Text x={79} y={252} text="one roller, two motors" middle />
        <Text x={251} y={252} text="one roller, one motor" middle />
      </svg>
    </Frame>
  );
}
