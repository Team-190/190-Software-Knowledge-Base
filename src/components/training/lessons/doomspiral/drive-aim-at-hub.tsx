import { useState, type JSX } from 'react';
import { Arrow, DIM, GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';

const GOAL = 100;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const rad = (d: number) => (d * Math.PI) / 180;
/** Goal and measurement are both plain numbers. Swap them, and the robot turns away from where it should face. */
export function WrongWayAround(): JSX.Element {
  const [order, setOrder] = useState<'right' | 'swapped'>('swapped');
  const [heading, setHeading] = useState(70);
  const way = order === 'right' ? 1 : -1;
  const box = useFrames((dt) => setHeading(heading + Math.max(-140, Math.min(140, way * wrap(GOAL - heading) * 3)) * dt));
  const at = useCalm() ? (order === 'right' ? GOAL : GOAL - 180) : heading;
  const off = wrap(GOAL - at);
  const ok = Math.abs(off) < 2;
  return (
    <Frame box={box}>
      <Choice<'right' | 'swapped'> label="Order of the numbers" options={[['right', 'goal, measurement'], ['swapped', 'measurement, goal']]} value={order} set={(v) => {
        setOrder(v);
        setHeading(70);
      }} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The robot from above, with a dashed line the way it should face. With the numbers in the right order, it turns to the line. Swapped, it turns away until it faces the opposite way.">
        <path d={`M165 100L${165 + 92 * Math.cos(rad(GOAL))} ${100 - 92 * Math.sin(rad(GOAL))}`} stroke={GREEN} strokeWidth="3" strokeDasharray="5 5" />
        <RobotTop x={165} y={100} heading={at} size={34} />
        <Arrow from={[165 + 38 * Math.cos(rad(at)), 100 - 38 * Math.sin(rad(at))]} to={[165 + 78 * Math.cos(rad(at)), 100 - 78 * Math.sin(rad(at))]} color={ok ? GREEN : ORANGE} />
        <Text x={10} y={24} text="goal" color="#9be3c0" bold />
        <Text x={46} y={24} text={`${GOAL}°`} />
        <Text x={10} y={44} text="off by" color={DIM} />
        <Text x={56} y={44} text={`${Math.abs(off).toFixed(0)}°`} bold color={ok ? '#9be3c0' : ORANGE} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setHeading(GOAL + (Math.random() - 0.5) * 160)}>
          Bump it
        </button>
      </div>
      <Say>{order === 'right' ? 'It turns toward the goal, from either side.' : 'It turns away! To the controller, the error has the wrong sign. It ends up facing backward.'}</Say>
    </Frame>
  );
}
