import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import { Launcher, lookup } from '../horse/shooter';
import s from '../lessons.module.css';
import { deg, rad, Turret, wrap } from './turret';

export { FlywheelTuner } from '../horse/33-hopper-feedforward';

const HUB = [150, 22];
const Y = 124;
/** Drive past the hub in SCORE. Three parts follow, each with its own number, unless the turret is locked. */
export function ThreeFollow(): JSX.Element {
  const [x, setX] = useState(40);
  const [locked, setLocked] = useState<number>();
  const aim = deg(Math.atan2(Y - HUB[1], HUB[0] - x));
  const far = Math.hypot(HUB[0] - x, Y - HUB[1]) / 40;
  const shot = lookup(far);
  const angle = locked ?? aim;
  const on = Math.abs(wrap(angle - aim)) < 2;
  return (
    <Frame>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="Left, the robot from above, driving past the hub with its turret pointed at it. Right, the hood and flywheel from the side. As the robot drives, all three change. With the turret locked, it stays where it was.">
        <rect x="2" y="2" width="206" height="156" rx="4" fill="#26282c" stroke={DIM} />
        <rect x={HUB[0] - 13} y={HUB[1] - 13} width="26" height="26" rx="3" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <path d={`M${x} ${Y}L${x + 150 * Math.cos(rad(angle))} ${Y - 150 * Math.sin(rad(angle))}`} stroke={on ? GREEN : ORANGE} strokeWidth="2" strokeDasharray="3 6" clipPath="url(#three)" />
        <clipPath id="three">
          <rect x="2" y="2" width="206" height="156" />
        </clipPath>
        <Turret x={x} y={Y} heading={0} angle={angle} good={on} size={18} />
        <g transform="translate(276 96) scale(.72)">
          <Launcher hood={shot.hood} aim lit />
        </g>
        {[
          ['turret', locked === undefined ? `${aim.toFixed(0)}°` : 'locked, 0 V', locked === undefined ? BLUE : ORANGE],
          ['hood', `${shot.hood.toFixed(0)}°`, BLUE],
          ['flywheel', `${shot.speed.toFixed(0)} rad/s`, BLUE],
        ].map(([name, value, color], i) => (
          <g key={name} transform={`translate(${4 + i * 109} 168)`}>
            <rect width="104" height="46" rx="7" fill="#26282c" stroke={color} strokeWidth="2" />
            <Text x={52} y={18} text={name} middle color={INK} />
            <Text x={52} y={37} text={value} middle bold color="#fff" />
          </g>
        ))}
      </svg>
      <Slide name="Drive past" min={25} max={185} value={x} set={setX} says="" />
      <div className={s.controls}>
        <Check label="Lock the turret" on={locked !== undefined} set={(v) => setLocked(v ? aim : undefined)} />
      </div>
      <Say>{locked === undefined ? 'RobotState works out all three, every loop. The shooter passes them on.' : on ? 'No volts, so the turret stays where it is. Now drive.' : 'The hood and flywheel still follow. The turret can’t, so the robot has to turn instead.'}</Say>
    </Frame>
  );
}
