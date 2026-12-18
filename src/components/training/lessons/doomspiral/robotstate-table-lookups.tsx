import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE, Text } from '../../figure/art';
import { length, minus, type Point } from '../../model/field';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { HUB, WholeField, X, Y } from '../rebuilt_2026/field';

const SPOT = { x: 3, y: 2.5 };
/** Two distances and two tables. Look up the feed table with the hub's distance, and the number is for the wrong throw. */
export function WhichDistance(): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: 9, y: 6.2 });
  const [use, setUse] = useState<'hub' | 'feed'>('hub');
  const hub = length(minus(robot, HUB));
  const feed = length(minus(robot, SPOT));
  const asked = use === 'hub' ? hub : feed;
  const off = asked - feed;
  const line = (to: Point, color: string, on: boolean) => <path d={`M${X(robot.x)} ${Y(robot.y)}L${X(to.x)} ${Y(to.y)}`} stroke={color} strokeWidth={on ? 3 : 1.5} strokeDasharray={on ? undefined : '4 5'} />;
  return (
    <Frame>
      <WholeField robot={robot} set={setRobot} says={`${hub.toFixed(1)} meters to the hub, ${feed.toFixed(1)} to the feed spot`} label="The robot with two lines: one to the hub and one to the feed spot. They're different lengths.">
        {line(HUB, BLUE, use === 'hub')}
        {line(SPOT, GREEN, use === 'feed')}
        <circle cx={X(SPOT.x)} cy={Y(SPOT.y)} r="7" fill={GREEN} />
      </WholeField>
      <svg viewBox="0 0 330 62" className={s.art} role="img" aria-label="The two distances">
        {[
          ['to the hub', hub, BLUE],
          ['to the feed spot', feed, GREEN],
        ].map(([name, d, color], i) => (
          <g key={name as string} transform={`translate(${4 + i * 164} 4)`}>
            <rect width="158" height="52" rx="7" fill="#26282c" stroke={color as string} strokeWidth="2" />
            <Text x={79} y={20} text={name as string} middle />
            <Text x={79} y={41} text={`${(d as number).toFixed(1)} m`} middle bold color="#fff" />
          </g>
        ))}
      </svg>
      <Choice<'hub' | 'feed'> label="Which distance to look up in the feed table" options={[['hub', 'Feed table ← hub distance'], ['feed', 'Feed table ← feed distance']]} value={use} set={setUse} />
      <Say>{Math.abs(off) < 0.25 ? (use === 'feed' ? 'The table answers the question you meant to ask.' : 'From here the two are almost the same, so you wouldn’t notice. Drag the robot.') : <>It asks for a {asked.toFixed(1)} m throw, but the spot is {feed.toFixed(1)} m away. It lands <b style={{ color: ORANGE }}>{Math.abs(off).toFixed(1)} m {off > 0 ? 'long' : 'short'}</b>.</>}</Say>
    </Frame>
  );
}
