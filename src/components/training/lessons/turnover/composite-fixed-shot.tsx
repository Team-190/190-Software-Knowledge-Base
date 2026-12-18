import { useState, type JSX } from 'react';
import { Arrow, DIM, GREEN, ORANGE } from '../../figure/art';
import { length, minus, type Point } from '../../model/field';
import { Frame, Say } from '../Frame';
import { HUB, WholeField, X, Y } from '../rebuilt_2026/field';

const SPOT: Point = { x: 1.7, y: 3.73 };
/** A fixed shot always goes the same way and the same distance. It's only right from one spot. */
export function OnlyFromHere(): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: 1.7, y: 6 });
  const land = { x: robot.x + HUB.x - SPOT.x, y: robot.y + HUB.y - SPOT.y };
  const off = length(minus(robot, SPOT));
  const hit = off < 0.45;
  return (
    <Frame>
      <WholeField robot={robot} set={setRobot} says={hit ? 'on the spot' : `${off.toFixed(1)} meters from the spot`} label="The field with a dashed square in front of the tower. An arrow shows where a fixed shot lands. It's always the same arrow, so it only reaches the hub from the dashed square." over={<Arrow from={[X(robot.x), Y(robot.y)]} to={[X(land.x), Y(land.y)]} color={hit ? GREEN : ORANGE} width={3} />}>
        <rect x={X(SPOT.x) - 12} y={Y(SPOT.y) - 12} width="24" height="24" rx="4" fill="none" stroke={hit ? GREEN : DIM} strokeWidth="2.5" strokeDasharray="4 3" />
      </WholeField>
      <Say>{hit ? 'From the right spot, it goes in. No cameras needed.' : `The turret, hood and flywheel always do the same thing, so from here it lands ${off.toFixed(1)} m off. Drag the robot to the dashed square.`}</Say>
    </Frame>
  );
}
