import { useState, type JSX } from 'react';
import { Arrow, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const FWD = 1; // m/s toward the reef, from the controllers
const SIDE = 0.4; // m/s along the face

/** The controllers' speeds are toward the reef and along it. The drive wants field x and y: turn them back the other way. */
export function TurnItBack(): JSX.Element {
  const [face, setFace] = useState('60');
  const [same, setSame] = useState(false);
  const th = rad(Number(face));
  const sg = same ? -1 : 1;
  const vx = FWD * Math.cos(th) - sg * SIDE * Math.sin(th);
  const vy = sg * FWD * Math.sin(th) + SIDE * Math.cos(th);
  const want = [FWD * Math.cos(th) - SIDE * Math.sin(th), FWD * Math.sin(th) + SIDE * Math.cos(th)];
  const ok = Math.abs(vx - want[0]) < 0.01 && Math.abs(vy - want[1]) < 0.01;
  const [cx, cy, px] = [165, 100, 70];
  return (
    <Frame>
      <Choice label="Reef face" options={[['0', 'Facing 0°'], ['60', '60°'], ['120', '120°'], ['180', '180°']]} value={face} set={setFace} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The robot with two arrows: a dashed green one where the controllers want it to go, and a solid one where the drive will actually take it after turning the speeds back into field x and y.">
        <Arrow from={[cx, cy]} to={[cx + want[0] * px, cy - want[1] * px]} color={GREEN} dashed />
        <Arrow from={[cx, cy]} to={[cx + vx * px, cy - vy * px]} color={ok ? GREEN : ORANGE} width={3.5} />
        <RobotTop x={cx} y={cy} heading={Number(face)} size={14} />
        <Text x={6} y={16} text={`asked: ${FWD} m/s toward the reef, ${SIDE} m/s along it`} color={INK} />
        <Text x={6} y={182} text={`field: x ${vx.toFixed(2)}, y ${vy.toFixed(2)} m/s`} bold color={ok ? GREEN : ORANGE} />
      </svg>
      <Check label="Use the same rotation as the error lesson" on={same} set={setSame} />
      <Say>{ok ? (same ? 'On this face the two rotations happen to agree. Try another face.' : 'Rotated back by +θ: the robot goes where the controllers meant.') : 'Rotated by −θ again, so the speeds are turned twice as far. The robot drives off at the wrong angle.'}</Say>
    </Frame>
  );
}
