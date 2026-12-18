import { useState, type JSX } from 'react';
import { Arrow, BLUE, GREEN, ORANGE } from '../../figure/art';
import type { Point } from '../../model/field';
import { Choice, Frame, Say } from '../Frame';
import { flip, HUB, RED, WholeField, X, Y, Zone } from '../rebuilt_2026/field';

/** The same robot at the same spot scores for one alliance, and feeds for the other. */
export function ScoreOrFeed(): JSX.Element {
  const [side, setSide] = useState<'blue' | 'red'>('blue');
  const [robot, setRobot] = useState<Point>({ x: 2.4, y: 6 });
  const blue = side === 'blue';
  const mine = blue ? robot.x <= 5.22 : robot.x >= 11.32;
  const to = mine ? (blue ? HUB : flip(HUB)) : { x: blue ? 3 : 13.54, y: robot.y >= 4.03 ? 5.5 : 2.5 };
  return (
    <Frame>
      <Choice<'blue' | 'red'> label="Alliance" options={[['blue', 'We’re blue'], ['red', 'We’re red']]} value={side} set={setSide} />
      <WholeField robot={robot} set={setRobot} says={mine ? 'in our zone' : 'outside our zone'} label="The field from above, with our alliance zone shaded, reaching just past our hub. Inside it, the robot shoots at the hub. Outside, it throws fuel back toward our side." over={<Arrow from={[X(robot.x), Y(robot.y)]} to={[X(to.x), Y(to.y)]} color={mine ? GREEN : ORANGE} width={3} />}>
        <Zone x={blue ? 2.61 : 13.93} y={4.035} w={5.22} h={8.07} color={blue ? BLUE : RED} lit={mine} />
      </WholeField>
      <Say>{mine ? 'In our zone, so it scores in our hub.' : 'Outside our zone, so it feeds: it throws fuel back to our side.'}</Say>
    </Frame>
  );
}
