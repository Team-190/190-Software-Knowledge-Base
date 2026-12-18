import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { rad, show, Turret } from './turret';

const OFF = 0.1635;
const PER = 62;
const BIG = 1.6; // the offset is drawn bigger, so it shows
/** Two tape measures. Spin the robot in place: the one from the middle doesn't change, but the shot does. */
export function TwoTapes(): JSX.Element {
  const [turn, setTurn] = useState(180);
  const [x, y] = [98, 92];
  const hub = [278, 92];
  const side = [Math.sin(rad(turn)), Math.cos(rad(turn))]; // to the robot's right, on the page
  const at = [x + side[0] * OFF * PER * BIG, y + side[1] * OFF * PER * BIG];
  const middle = (hub[0] - x) / PER;
  const real = Math.hypot(middle - side[0] * OFF, side[1] * OFF);
  const off = Math.round((real - middle) * 100);
  return (
    <Frame>
      <svg viewBox="0 0 330 184" className={s.art} role="img" aria-label="The robot from above, with the shooter to the right of its middle. One line goes from the robot's middle to the hub, another from the shooter. Turning the robot changes only the second.">
        <rect x={hub[0] - 20} y={hub[1] - 20} width="40" height="40" rx="5" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <path d={`M${x} ${y}L${hub.join(' ')}`} stroke={DIM} strokeWidth="2" strokeDasharray="5 5" />
        <Turret x={x} y={y} heading={turn} angle={(Math.atan2(at[1] - hub[1], hub[0] - at[0]) * 180) / Math.PI} offset={OFF * PER * BIG} size={34} good />
        <path d={`M${at.join(' ')}L${hub.join(' ')}`} stroke={BLUE} strokeWidth="3" />
        <circle cx={x} cy={y} r="4" fill={INK} />
        <path d="M14 158h18" stroke={DIM} strokeWidth="2" strokeDasharray="5 5" />
        <Text x={38} y={162} text={`middle: ${middle.toFixed(2)} m`} />
        <path d="M172 158h18" stroke={BLUE} strokeWidth="3" />
        <Text x={196} y={162} text={`shooter: ${real.toFixed(2)} m`} bold color="#fff" />
      </svg>
      <Slide name="Turn it" min={0} max={360} step={5} value={turn} set={setTurn} says={show(turn)} />
      <Say>{Math.abs(off) < 3 ? 'From here, both tapes say about the same. Turn the robot.' : <>The robot hasn’t moved, but the shooter is <b style={{ color: ORANGE }}>{Math.abs(off)} cm {off > 0 ? 'farther' : 'closer'}</b>. The fuel leaves from there.</>}</Say>
    </Frame>
  );
}
