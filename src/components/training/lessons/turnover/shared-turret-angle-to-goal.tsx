import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { deg, rad, show, Turret, wrap } from './turret';

const HUB = [262, 46];
const PER = 62; // drawing units in a meter
const OFF = 0.1635; // the turret is this far right of the robot's middle, in meters

/** Aim in two steps: from where the turret really is, and in the robot's own angles. */
export function FromWhereAndWhich(): JSX.Element {
  const [heading, setHeading] = useState(35);
  const [x, setX] = useState(90);
  const [from, setFrom] = useState(false);
  const [own, setOwn] = useState(false);
  const y = 150;
  // The drawing exaggerates the offset by 1.6, so it can be seen.
  const off = OFF * PER * 1.6;
  const turret = [x + off * Math.sin(rad(heading)), y + off * Math.cos(rad(heading))];
  const start = from ? turret : [x, y];
  const field = deg(Math.atan2(start[1] - HUB[1], HUB[0] - start[0]));
  const told = own ? wrap(field - heading) : field; // the number the turret gets
  const points = told + heading; // where that makes it point on the field
  const far = Math.hypot(HUB[0] - turret[0], turret[1] - HUB[1]);
  const right = deg(Math.atan2(turret[1] - HUB[1], HUB[0] - turret[0]));
  const miss = wrap(points - right);
  const by = Math.abs((Math.tan(rad(Math.min(80, Math.abs(miss)))) * far) / PER / 1.6);
  const hits = Math.abs(miss) < 0.5;
  return (
    <Frame>
      <svg viewBox="0 0 330 206" className={s.art} role="img" aria-label="The robot from above, with its turret off to the right of the middle, and the hub. A dashed line shows where a shot would go. It only reaches the middle of the hub when the angle is measured from the turret, and compared with the way the robot faces.">
        <rect x={HUB[0] - 20} y={HUB[1] - 20} width="40" height="40" rx="5" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <circle cx={HUB[0]} cy={HUB[1]} r="4" fill="#d9a514" />
        <path d={`M${turret.join(' ')}L${turret[0] + 420 * Math.cos(rad(points))} ${turret[1] - 420 * Math.sin(rad(points))}`} stroke={hits ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="4 6" />
        {!from && <path d={`M${x} ${y}L${HUB.join(' ')}`} stroke={DIM} strokeDasharray="3 5" />}
        <Turret x={x} y={y} heading={heading} angle={points} good={hits} offset={off} />
        <circle cx={x} cy={y} r="3" fill={INK} />
        <Text x={6} y={18} text={`The turret is told ${show(told)}`} bold color="#fff" />
      </svg>
      <Slide name="Drive" min={50} max={180} value={x} set={setX} says="" />
      <Slide name="Turn it" min={-60} max={120} value={heading} set={setHeading} says={show(heading)} />
      <div className={s.controls}>
        <Check label="Take away the robot’s angle" on={own} set={setOwn} />
        <Check label="Start at the turret" on={from} set={setFrom} />
      </div>
      <Say>{!own ? 'The turret turns on the robot, so its angle starts from the robot. Turn the robot and watch it miss.' : hits ? 'Right in the middle, wherever the robot is and whichever way it faces.' : from ? '' : `Close! But the angle was measured from the robot’s middle, so it misses by about ${Math.round(by * 100)} cm.`}</Say>
    </Frame>
  );
}
