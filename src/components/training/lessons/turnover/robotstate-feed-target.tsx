import { useState, type JSX } from 'react';
import { Arrow, DIM, GREEN, INK, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Choice, Frame, Say } from '../Frame';
import { WholeField, X, Y } from '../rebuilt_2026/field';

const SPOTS = [
  { side: 'blue', name: 'depot', x: 3, y: 5.5 },
  { side: 'blue', name: 'outpost', x: 3, y: 2.5 },
  { side: 'red', name: 'outpost', x: 13.54, y: 5.57 },
  { side: 'red', name: 'depot', x: 13.54, y: 2.57 },
] as const;

/** Four spots to feed to. Red's two are the other way up, because the field is turned half way around. */
export function TurnedAround(): JSX.Element {
  const [side, setSide] = useState<'blue' | 'red'>('blue');
  const [robot, setRobot] = useState<Point>({ x: 8.3, y: 6.6 });
  const top = robot.y >= 4.035;
  const to = SPOTS.find((p) => p.side === side && p.y > 4 === top)!;
  return (
    <Frame>
      <Choice<'blue' | 'red'> label="Alliance" options={[['blue', 'We’re blue'], ['red', 'We’re red']]} value={side} set={setSide} />
      <WholeField robot={robot} set={setRobot} says={`${top ? 'upper' : 'lower'} half, feeding the ${to.name}`} label="The field from above with a line across its middle. Each side has a depot spot and an outpost spot. Blue's depot is in the upper half, and red's is in the lower half. The robot feeds to its own side, in the half it's in." over={<Arrow from={[X(robot.x), Y(robot.y)]} to={[X(to.x), Y(to.y)]} color={GREEN} width={3} />}>
        <path d={`M${X(0)} ${Y(4.035)}H${X(16.54)}`} stroke={INK} strokeDasharray="4 5" opacity="0.6" />
        {SPOTS.map((p) => (
          <g key={p.side + p.name}>
            <circle cx={X(p.x)} cy={Y(p.y)} r="7" fill={p === to ? GREEN : '#26282c'} stroke={p === to ? '#fff' : DIM} strokeWidth="2" />
            <Text x={X(p.x)} y={Y(p.y) + (p.y > 4 ? -14 : 23)} text={p.name} middle bold={p === to} color={p === to ? '#9be3c0' : INK} />
          </g>
        ))}
      </WholeField>
      <Say>{`In the ${top ? 'upper' : 'lower'} half, ${side} feeds to its ${to.name}. Now switch alliances: the same half is the other one.`}</Say>
    </Frame>
  );
}
