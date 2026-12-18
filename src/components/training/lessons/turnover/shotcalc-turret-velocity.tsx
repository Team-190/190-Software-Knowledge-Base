import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { deg, rad, show, Turret } from './turret';

/** Only the sideways part of your speed turns the turret, and it matters less from far away. */
export function SidewaysPart(): JSX.Element {
  const [way, setWay] = useState(60);
  const [far, setFar] = useState(2.5);
  const speed = 3;
  const along = speed * Math.cos(rad(way));
  const side = speed * Math.sin(rad(way));
  const rate = deg(-side / far);
  const hub = [300, 120];
  const x = hub[0] - far * 58;
  const K = 24;
  const tip: [number, number] = [x + along * K, 120 - side * K];
  return (
    <Frame>
      <svg viewBox="0 0 330 232" className={s.art} role="img" aria-label="The robot drives at 3 meters per second in some direction. Its speed is split into a part toward the hub and a part sideways. Only the sideways part changes the direction to the hub.">
        <path d={`M${x} 120H${hub[0]}`} stroke={DIM} strokeDasharray="4 5" strokeWidth="2" />
        <rect x={hub[0] - 17} y={hub[1] - 17} width="34" height="34" rx="4" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <Turret x={x} y={120} heading={way} angle={0} size={19} good />
        <path d={`M${tip[0]} 120V${tip[1]}M${x} ${tip[1]}H${tip[0]}`} stroke={DIM} strokeDasharray="3 4" />
        {Math.abs(along) > 0.4 && <Arrow from={[x, 120]} to={[tip[0], 120]} color={DIM} width={4} />}
        {Math.abs(side) > 0.4 && <Arrow from={[x, 120]} to={[x, tip[1]]} color={GREEN} width={5} />}
        <Arrow from={[x, 120]} to={tip} color={BLUE} width={3} />
        <Text x={8} y={18} text={`sideways: ${Math.abs(side).toFixed(1)} m/s`} bold color="#9be3c0" />
        <Text x={8} y={226} text="blue: the way it drives" color="#86b6ef" />
        <Text x={322} y={226} text={`${far.toFixed(1)} m away`} end />
      </svg>
      <p className={s.big}>
        {show(rate)}/s <span>is how fast the turret must turn</span>
      </p>
      <Slide name="Direction" min={-180} max={180} step={10} value={way} set={setWay} says={show(way)} />
      <Slide name="Distance" min={1.5} max={4.2} step={0.1} value={far} set={setFar} says={`${far.toFixed(1)} m`} />
      <Say>{Math.abs(side) < 0.3 ? 'Straight at the hub, or straight away from it: the direction to it never changes.' : Math.abs(along) < 0.3 ? 'All sideways. This is when the turret has to turn the fastest. Now back up.' : 'Only the sideways part counts, and the farther away, the less it matters.'}</Say>
    </Frame>
  );
}
