import { useState, type JSX } from 'react';
import { Arrow, DIM, GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';

const HUB: [number, number] = [250, 95];
const SIDE = -90; // the shooter faces out of the robot's right side
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const rad = (d: number) => (d * Math.PI) / 180;

/** While the trigger is held, the drive's turning comes from the hub's direction. The sticks still move the robot. */
export function HoldToAim(): JSX.Element {
  const [held, setHeld] = useState<'no' | 'yes'>('no');
  const [t, setT] = useState(0);
  const [heading, setHeading] = useState(30);
  const x = 110 + 55 * Math.cos(t * 0.6);
  const y = 95 + 45 * Math.sin(t * 0.6);
  const want = (Math.atan2(-(HUB[1] - y), HUB[0] - x) * 180) / Math.PI - SIDE;
  const still = useCalm();
  const box = useFrames((dt) => {
    setT((v) => v + dt);
    setHeading((h) => (held === 'yes' ? h + Math.max(-200, Math.min(200, wrap(want - h) * 6)) * dt : h + 25 * dt));
  });
  const shown = still && held === 'yes' ? want : heading;
  const aim = shown + SIDE;
  const off = Math.abs(wrap(want - shown));
  return (
    <Frame box={box}>
      <Choice<'no' | 'yes'> label="Right trigger" options={[['no', 'Let go'], ['yes', 'Held']]} value={held} set={setHeld} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The robot from above, driving a loop near the hub. An arrow out of its side shows where the shooter points. With the trigger held, the robot keeps turning so the arrow stays on the hub.">
        <circle cx={HUB[0]} cy={HUB[1]} r="18" fill="none" stroke={GREEN} strokeWidth="3" />
        <Text x={HUB[0]} y={HUB[1] + 36} text="hub" middle color="#9be3c0" />
        <path d={`M${x} ${y}L${HUB[0]} ${HUB[1]}`} stroke={DIM} strokeDasharray="4 5" />
        <RobotTop x={x} y={y} heading={shown} size={26} />
        <Arrow from={[x + 22 * Math.cos(rad(aim)), y - 22 * Math.sin(rad(aim))]} to={[x + 58 * Math.cos(rad(aim)), y - 58 * Math.sin(rad(aim))]} color={off < 4 ? GREEN : ORANGE} />
        <Text x={10} y={24} text={`shooter off by ${off.toFixed(0)}°`} bold color={off < 4 ? '#9be3c0' : ORANGE} />
      </svg>
      <Say>{held === 'yes' ? 'Held: the robot still goes where the sticks say, but it turns so its side faces the hub.' : 'Let go: the right stick turns the robot, and the shooter points wherever it happens to.'}</Say>
    </Frame>
  );
}
