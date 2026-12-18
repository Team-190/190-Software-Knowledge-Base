import type { JSX } from 'react';
import { BLUE, DIM, FUEL, INK, ORANGE, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { Bar } from './intake';

/** The constructor's number for a part, next to it. */
function Tag({ x, y, n, color }: { x: number; y: number; n: number; color: string }): JSX.Element {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="12" fill={color} stroke="#fff" strokeWidth="1.5" />
      <text y="5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">
        {n}
      </text>
    </g>
  );
}
const ROLLER = '#1c5cab';
const SLIDE = '#a04a22';

/** The intake from above: its five motors and the trigger, numbered in the order the constructor takes them. */
export function IntakeMap(): JSX.Element {
  return (
    <Frame caption="The numbers are the order the constructor wants. Java can’t tell 1, 2 and 3 apart, or 4 and 5, so it won’t warn you if you swap them.">
      <svg
        viewBox="0 0 330 250"
        className={s.art}
        role="img"
        aria-label="The intake from above, numbered in the constructor's order: 1 and 2 the left and right motors on the ends of the one intake roller, 3 kicker, 4 left extension, 5 right extension, and 6 the driver's right trigger. 1, 2 and 3 use roller IO. 4 and 5 are extensions."
      >
        <rect x="62" y="120" width="206" height="94" rx="6" fill="#34373d" stroke={INK} strokeWidth="2" />
        <Text x={165} y={203} text="Robot" middle bold />
        <path d="M74 190V56H256V190" fill="none" stroke={DIM} strokeWidth="2" />
        <g stroke={ORANGE} strokeWidth="7" strokeLinecap="round">
          <path d="M74 60V186M256 60V186" />
        </g>
        <Bar id="map-i" x={82} y={42} w={166} on />
        <Bar id="map-k" x={88} y={134} w={154} on />
        <Tag x={98} y={52} n={1} color={ROLLER} />
        <Tag x={232} y={52} n={2} color={ROLLER} />
        <Tag x={165} y={144} n={3} color={ROLLER} />
        <Tag x={74} y={102} n={4} color={SLIDE} />
        <Tag x={256} y={102} n={5} color={SLIDE} />
        <Text x={98} y={33} text="Left motor" middle />
        <Text x={232} y={33} text="Right motor" middle />
        <Text x={165} y={57} text="Intake roller" middle bold />
        <Text x={165} y={174} text="Kicker" middle />
        <Text x={4} y={68} text="Left" />
        <Text x={4} y={82} text="extension" />
        <Text x={326} y={68} text="Right" end />
        <Text x={326} y={82} text="extension" end />
        <Tag x={74} y={234} n={6} color="#6b5410" />
        <Text x={94} y={238} text="The driver’s right trigger" />
        <path d="M165 4v10m-5 -5l5 6l5 -6" stroke={FUEL} strokeWidth="2.5" fill="none" />
        <Text x={178} y={13} text="fuel comes in here" />
      </svg>
    </Frame>
  );
}
