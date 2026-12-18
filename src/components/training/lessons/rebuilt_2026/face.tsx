import { useState, type JSX } from 'react';
import { Arrow, BLUE, GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const show = (d: number) => `${Math.round(wrap(d))}°`.replace('-', '−');

/** Turn the whole robot until its shooter points at the target. The right heading isn't the direction to the target. */
export function TurnTheRobot({ turret }: { /** Turnover's shooter is a turret that's stuck at some angle. DoomSpiral's is bolted on, facing right. */ turret?: boolean }): JSX.Element {
  const [heading, setHeading] = useState(0);
  const [stuck, setStuck] = useState(60);
  const on = turret ? stuck : -90; // which way the shooter points, from the robot's front
  const hub = [262, 48];
  const c = [112, 130];
  const side = turret ? 14 : -16; // Turnover's sits right of the middle, DoomSpiral's left
  const at = [c[0] + side * Math.sin(rad(heading)), c[1] + side * Math.cos(rad(heading))];
  const want = (Math.atan2(at[1] - hub[1], hub[0] - at[0]) * 180) / Math.PI;
  const points = heading + on;
  const off = wrap(points - want);
  const hit = Math.abs(off) < 2;
  const tip = (a: number, r: number): [number, number] => [at[0] + r * Math.cos(rad(a)), at[1] - r * Math.sin(rad(a))];
  return (
    <Frame>
      <svg viewBox="0 0 330 206" className={s.art} role="img" aria-label="The robot from above. A blue arrow shows the robot's front, and another arrow shows where the shooter points. The shooter points at the target only when the robot faces somewhere else.">
        <rect x={hub[0] - 20} y={hub[1] - 20} width="40" height="40" rx="5" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <path d={`M${at.join(' ')}L${hub.join(' ')}`} stroke="#d9a514" strokeWidth="2" strokeDasharray="4 5" />
        <RobotTop x={c[0]} y={c[1]} heading={heading} size={34} />
        <Arrow from={[c[0] + 40 * Math.cos(rad(heading)), c[1] - 40 * Math.sin(rad(heading))]} to={[c[0] + 68 * Math.cos(rad(heading)), c[1] - 68 * Math.sin(rad(heading))]} color={BLUE} />
        <Arrow from={[at[0], at[1]]} to={tip(points, 62)} color={hit ? GREEN : ORANGE} width={6} />
        <circle cx={at[0]} cy={at[1]} r="10" fill="#34373d" stroke={hit ? GREEN : ORANGE} strokeWidth="3" />
        <Text x={324} y={150} text={`to the target: ${show(want)}`} end color="#e8c766" />
        <Text x={324} y={170} text={`robot faces: ${show(heading)}`} end color="#86b6ef" />
        <Text x={324} y={190} text={`shooter points: ${show(points)}`} end bold color={hit ? '#9be3c0' : ORANGE} />
      </svg>
      <Slide name="Turn robot" min={-180} max={180} value={heading} set={setHeading} says={show(heading)} />
      {turret && <Slide name="Turret stuck at" min={-120} max={120} step={5} value={stuck} set={setStuck} says={show(stuck)} />}
      <Say>{hit ? `It points at the target, and the robot faces ${show(heading)}. The difference is how the shooter sits on the robot.` : 'Turn the robot until the shooter points along the yellow line. Then read the numbers.'}</Say>
    </Frame>
  );
}
