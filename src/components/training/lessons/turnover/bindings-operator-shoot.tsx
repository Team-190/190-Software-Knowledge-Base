import { useState, type JSX } from 'react';
import type { Point } from '../../model/field';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts } from '../parts';
import { WholeField, Zone } from '../rebuilt_2026/field';

const LINE = 4;
/** B8 looks at where the robot is and waits until it's ready. H1 does neither. */
export function AskOrForce(): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: 7, y: 5.6 });
  const [key, setKey] = useState<'B8' | 'H1'>('B8');
  const home = robot.x < LINE;
  const force = key === 'H1';
  return (
    <Frame>
      <WholeField robot={robot} set={setRobot} says={home ? 'in the alliance zone' : 'outside the alliance zone'} label="The whole field with the blue alliance zone marked. The robot can be dragged in and out of it.">
        <Zone x={LINE / 2} y={4.035} w={LINE} h={8.07} lit={home} />
      </WholeField>
      <div className={s.controls}>
        <span>Operator holds:</span>
        <Choice<'B8' | 'H1'> label="Which key" options={[['B8', 'B8'], ['H1', 'H1, H2 or H3']]} value={key} set={setKey} />
      </div>
      <svg viewBox="0 0 330 74" className={s.art} role="img" aria-label="What the shooter aims at, and when fuel goes in.">
        <Parts
          y={0}
          rows={[
            { name: 'Goal', does: force || home ? 'SCORE' : 'FEED', is: force && !home ? 'bad' : 'good' },
            { name: 'Fuel goes in', does: force ? 'right away' : 'when it’s ready', is: force ? 'bad' : 'good' },
          ]}
        />
      </svg>
      <Say>{force ? (home ? 'The zone says the same thing, but the first fuel leaves before the wheel is up to speed.' : 'It shoots at the hub from out here. That’s what you want if the robot is wrong about where it is.') : 'The robot decides by itself where to shoot, and when.'}</Say>
    </Frame>
  );
}
