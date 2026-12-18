import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const AHEAD = 0.8; // m the robot still has to drive toward the reef
const SIDE = 0.3; // m it's off to the side
const PX = 115;
const [CX, CY] = [190, 82];

/** The same error, measured two ways: along the field's x and y, or toward the reef and along its face. */
export function TurnTheRuler(): JSX.Element {
  const [face, setFace] = useState('60');
  const [wrong, setWrong] = useState(false);
  const th = rad(Number(face));
  // The error, setpoint minus robot, in field coordinates.
  const ex = AHEAD * Math.cos(th) - SIDE * Math.sin(th);
  const ey = AHEAD * Math.sin(th) + SIDE * Math.cos(th);
  const sign = wrong ? -1 : 1;
  const xp = ex * Math.cos(th) + sign * ey * Math.sin(th);
  const yp = -sign * ex * Math.sin(th) + ey * Math.cos(th);
  const P = (x: number, y: number): [number, number] => [CX + x * PX, CY - y * PX];
  const robot = P(-ex, -ey);
  const ok = Math.abs(xp - AHEAD) < 0.01 && Math.abs(yp - SIDE) < 0.01;
  const along = (d: number, n: number): [number, number] => P(-ex + d * Math.cos(th) - n * Math.sin(th), -ey + d * Math.sin(th) + n * Math.cos(th));
  return (
    <Frame>
      <Choice label="Reef face" options={[['0', 'Facing 0°'], ['60', '60°'], ['120', '120°'], ['180', '180°']]} value={face} set={setFace} />
      <svg viewBox="0 0 330 232" className={s.art} role="img" aria-label="A reef face with its post, and the robot behind and off to the side of it. Gray arrows show the error along the field's x and y; colored arrows show the same error toward the reef and along its face.">
        <path d={`M${P(Math.cos(th) * 0.25 - Math.sin(th) * 0.7, Math.sin(th) * 0.25 + Math.cos(th) * 0.7).join(' ')}L${P(Math.cos(th) * 0.25 + Math.sin(th) * 0.7, Math.sin(th) * 0.25 - Math.cos(th) * 0.7).join(' ')}`} stroke="#5a5d63" strokeWidth="10" />
        <circle cx={CX} cy={CY} r="6" fill={GREEN} />
        {Math.abs(ex) > 0.05 && <Arrow from={robot} to={[robot[0] + ex * PX, robot[1]]} color={DIM} dashed />}
        {Math.abs(ey) > 0.05 && <Arrow from={[robot[0] + ex * PX, robot[1]]} to={[CX, CY]} color={DIM} dashed />}
        <Arrow from={robot} to={along(AHEAD, 0)} color={BLUE} />
        <Arrow from={along(AHEAD, 0)} to={along(AHEAD, SIDE)} color={ORANGE} />
        <RobotTop x={robot[0]} y={robot[1]} heading={Number(face)} size={14} />
        <Text x={6} y={16} text={`field: ex ${ex.toFixed(2)}, ey ${ey.toFixed(2)}`} color={INK} />
        <Text x={6} y={208} text={`toward the reef: ${xp.toFixed(2)} m`} bold color={ok ? BLUE : ORANGE} />
        <Text x={6} y={226} text={`along the face: ${yp.toFixed(2)} m`} bold color={ORANGE} />
      </svg>
      <Check label="Rotate by +θ instead of −θ" on={wrong} set={setWrong} />
      <Say>{face === '0' ? 'This face points along the field’s x, so both ways of measuring agree.' : wrong ? 'Rotated the wrong way: the numbers no longer match the blue and orange arrows, except on a face at 0° or 180°.' : `The field’s x and y change with the face. Toward the reef is always ${AHEAD} m, and along the face always ${SIDE} m.`}</Say>
    </Frame>
  );
}
