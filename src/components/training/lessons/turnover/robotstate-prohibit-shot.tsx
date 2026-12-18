import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import type { Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { HUB, WholeField, X, Y, Zone } from '../rebuilt_2026/field';

const within = (p: Point, z: { x: number; y: number; w: number; h: number }) => Math.abs(p.x - z.x) <= z.w / 2 && Math.abs(p.y - z.y) <= z.h / 2;
const NO = [
  { x: 0.57, y: 3.73, w: 1.14, h: 1.14 },
  { x: 15.97, y: 4.34, w: 1.14, h: 1.14 },
  { x: 8.27, y: 4.035, w: 6.1, h: 1.2 },
];
const DUCK = [4.62, 11.92].flatMap((x) => [{ x, y: 7.43, w: 1.28, h: 1.28 }, { x, y: 0.6, w: 1.28, h: 1.2 }]);

/** Four separate reasons not to shoot. Any one of them is enough. */
export function AnyReason(): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: 2.2, y: 5.6 });
  const [wrap, setWrap] = useState(false);
  const tuck = DUCK.some((z) => Math.abs(robot.x - z.x) <= z.w / 2 + 0.4 && Math.abs(robot.y - z.y) <= z.h / 2 + 0.4);
  const zone = NO.some((z) => within(robot, z));
  const close = Math.hypot(robot.x - HUB.x, robot.y - HUB.y) < 0.75;
  const why = [wrap && 'the turret is unwrapping', tuck && 'the hood has to fold', zone && 'it’s in a no-shooting zone', close && 'it’s too close to work out a shot'].filter(Boolean) as string[];
  return (
    <Frame>
      <WholeField robot={robot} set={setRobot} says={why.length ? `no shooting: ${why.join(', ')}` : 'free to shoot'} label="The field from above. Orange areas are where the robot must not shoot: the towers, and the strip between the two hubs. Blue areas are the trenches, where the hood folds down." over={<circle cx={X(robot.x)} cy={Y(robot.y)} r="17" fill="none" stroke={why.length ? ORANGE : GREEN} strokeWidth="3.5" />}>
        {NO.map((z, i) => (
          <Zone key={i} {...z} color={ORANGE} lit={within(robot, z)} />
        ))}
        {DUCK.map((z, i) => (
          <Zone key={i} {...z} lit={Math.abs(robot.x - z.x) <= z.w / 2 + 0.4 && Math.abs(robot.y - z.y) <= z.h / 2 + 0.4} />
        ))}
      </WholeField>
      <div className={s.controls}>
        <Check label="Turret is unwrapping" on={wrap} set={setWrap} />
      </div>
      <Say>{why.length ? `No shot, because ${why.join(', and ')}.` : 'Free to shoot. Drag it into a trench, the orange areas, or right up to the hub.'}</Say>
    </Frame>
  );
}
