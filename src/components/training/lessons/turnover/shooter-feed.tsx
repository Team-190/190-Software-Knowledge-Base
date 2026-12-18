import { useState, type JSX } from 'react';
import { Arrow, BLUE, GREEN, ORANGE } from '../../figure/art';
import type { Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts } from '../parts';
import { HUB, WholeField, X, Y, Zone } from '../rebuilt_2026/field';

/** FEED copied straight from SCORE. Two of the three parts already know they're feeding. One doesn't. */
export function CopiedFromScore(): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: 8, y: 6.4 });
  const [fixed, setFixed] = useState(false);
  const feed = { x: 3, y: robot.y >= 4.035 ? 5.5 : 2.5 };
  const to = fixed ? feed : HUB;
  return (
    <Frame>
      <WholeField robot={robot} set={setRobot} says={fixed ? 'aiming at the feed spot' : 'aiming at the hub'} label="The robot outside its zone. An arrow shows where the turret points. Copied from SCORE, it points at the hub. Changed, it points at the feed spot." over={<Arrow from={[X(robot.x), Y(robot.y)]} to={[X(to.x), Y(to.y)]} color={fixed ? GREEN : ORANGE} width={3} />}>
        <Zone x={2.61} y={4.035} w={5.22} h={8.07} color={BLUE} />
        <circle cx={X(feed.x)} cy={Y(feed.y)} r="8" fill="none" stroke={GREEN} strokeWidth="2.5" strokeDasharray="3 3" />
      </WholeField>
      <svg viewBox="0 0 330 112" className={s.art} role="img" aria-label="What each part does outside the zone">
        <Parts
          rows={[
            { name: 'Turret', does: fixed ? 'at the feed spot' : 'at the hub!', is: fixed ? 'good' : 'bad' },
            { name: 'Hood', does: 'RobotState: feed angle', is: 'good' },
            { name: 'Flywheel', does: 'RobotState: feed speed', is: 'good' },
          ]}
        />
      </svg>
      <div className={s.controls}>
        <Check label="Change the target" on={fixed} set={setFixed} />
      </div>
      <Say>{fixed ? 'All three agree now.' : 'Outside the zone, RobotState already answers with feed numbers. But you tell the turret what to aim at.'}</Say>
    </Frame>
  );
}
