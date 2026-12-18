import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, ORANGE, Text } from '../../figure/art';
import { CreepingRobot as Creeping } from '../horse/10-deadband';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

/** The stick rests a little off center, and the robot creeps. */
export function CreepingRobot({ top }: { top: number }): JSX.Element {
  return <Creeping top={top} square={false} />;
}

type How = 'axes' | 'vector';
const DEAD = 0.25; // much bigger than a real one, so it's easy to see
const R = 92;
const [CX, CY] = [120, 112];
const past = (v: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - DEAD)) / (1 - DEAD);

/** A deadband on each axis eats the small part of a slanted push, so the robot goes another way than the stick. */
export function SameDirection(): JSX.Element {
  const [how, setHow] = useState<How>('axes');
  const [deg, setDeg] = useState(15);
  const a = (deg * Math.PI) / 180;
  const push = { x: 0.8 * Math.sin(a), y: 0.8 * Math.cos(a) };
  const long = past(0.8);
  const go = how === 'axes' ? { x: past(push.x), y: past(push.y) } : { x: long * Math.sin(a), y: long * Math.cos(a) };
  const goes = Math.round((Math.atan2(go.x, go.y) * 180) / Math.PI);
  const at = (p: { x: number; y: number }, r = R): [number, number] => [CX + p.x * r, CY - p.y * r];
  return (
    <Frame>
      <Choice<How> label="Where the deadband goes" options={[['axes', 'On x and y'], ['vector', 'On the whole push']]} value={how} set={setHow} />
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="A joystick from above with its dead zone shaded. With a deadband on x and y, the dead zone is a cross and slanted pushes come out in a different direction. With one deadband on the whole push, it's a small circle and the direction stays.">
        <circle cx={CX} cy={CY} r={R + 6} fill="#26282c" stroke={DIM} strokeWidth="2" />
        <clipPath id="stick-face">
          <circle cx={CX} cy={CY} r={R + 5} />
        </clipPath>
        <g fill={ORANGE} opacity="0.25" clipPath="url(#stick-face)">
          {how === 'vector' ? <circle cx={CX} cy={CY} r={DEAD * R} /> : <path d={`M${CX - DEAD * R} ${CY - 110}h${2 * DEAD * R}v220h${-2 * DEAD * R}ZM${CX - 110} ${CY - DEAD * R}h220v${2 * DEAD * R}h-220Z`} />}
        </g>
        <Arrow from={[CX, CY]} to={at(push, R * 1.12)} dashed />
        <Arrow from={[CX, CY]} to={at(go)} color={BLUE} width={4} />
        <Text x={236} y={62} text="The push" />
        <Text x={236} y={80} text={`${deg}° right`} bold color="#fff" />
        <Text x={236} y={118} text="The robot" color="#86b6ef" />
        <Text x={236} y={136} text={`${goes}° right`} bold color="#fff" />
      </svg>
      <Slide name="Push" min={0} max={90} step={5} value={deg} set={setDeg} says={`${deg}°`} />
      <Say>{goes === deg ? (how === 'vector' ? 'It goes where you push. Only “how hard” got smaller.' : 'This direction happens to work. Try a slightly slanted push.') : goes === 0 || goes === 90 ? 'The small sideways part fell in the dead zone, so the robot goes dead straight.' : 'Both parts lost the same amount, which changes the direction.'}</Say>
    </Frame>
  );
}
