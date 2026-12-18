import type { JSX } from 'react';
import { BLUE, INK, ORANGE, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

const W = 146;

/** A puzzle piece: a tab on top that fits the notch in the piece above it. */
function Piece({ y, h, color, stroke, tab, notch, title, note }: { y: number; h: number; color: string; stroke: string; tab?: boolean; notch?: boolean; title: string; note: string }): JSX.Element {
  const a = W / 2 - 18;
  const b = W / 2 + 18;
  return (
    <g transform={`translate(0 ${y})`}>
      <path d={`M0 0${tab ? `H${a}v-12H${b}v12` : ''}H${W}V${h}${notch ? `H${b}v-12H${a}v12` : ''}H0Z`} fill={color} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
      <Text x={W / 2} y={notch ? h / 2 - 8 : h / 2 - 2} text={title} middle bold color="#fff" />
      <Text x={W / 2} y={notch ? h / 2 + 7 : h / 2 + 13} text={note} middle />
    </g>
  );
}

function Stack({ x, where, middle, note, color, stroke }: { x: number; where: string; middle: string; note: string; color: string; stroke: string }): JSX.Element {
  return (
    <g transform={`translate(${x} 0)`}>
      <Text x={W / 2} y={16} text={where} middle />
      <Piece y={28} h={58} color="#34373d" stroke={INK} notch title="Roller floor" note="states and command" />
      <Piece y={104} h={62} color={color} stroke={stroke} tab notch title={middle} note={note} />
      <Piece y={184} h={44} color="#3c3a2a" stroke="#d9a514" tab title="The constants" note="from lesson 17" />
    </g>
  );
}

/** Two roller floors, each three pieces. Only the middle piece is different. */
export function FloorParts(): JSX.Element {
  return (
    <Frame caption="Only the middle piece changes.">
      <svg
        viewBox="0 0 330 234"
        className={s.art}
        role="img"
        aria-label="Two stacks of puzzle pieces, side by side. In both, the constants from lesson 17 fit into a motor piece, and the motor piece fits into the roller floor. The roller floor and the constants are the same in both stacks. In the simulator, the motor piece is simulated motors. On the robot, it is real motors."
      >
        <Stack x={9} where="In the simulator" middle="Simulated motors" note="math on your laptop" color="#1c3f6b" stroke={BLUE} />
        <Stack x={175} where="On the robot" middle="Real motors" note="31 and 32, on CAN" color="#6b3a26" stroke={ORANGE} />
      </svg>
    </Frame>
  );
}
