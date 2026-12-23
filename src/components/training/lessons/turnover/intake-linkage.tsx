import { useState, type JSX } from 'react';
import { ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { at, DOWN, IN, joints, Linkage, LINKS, type XY } from '../rebuilt_2026/fourbar';

type Name = 'AB' | 'BC' | 'CD' | 'DA';
const WHICH: Record<Name, { from: 'a' | 'b' | 'c' | 'd'; to: 'a' | 'b' | 'c' | 'd'; name: string; inches: number; job: string }> = {
  AB: { from: 'a', to: 'b', name: 'the crank', inches: LINKS.crank, job: 'The motor turns it. Its angle is the one the code controls.' },
  BC: { from: 'b', to: 'c', name: 'the coupler', inches: LINKS.coupler, job: 'It carries the roller, so its path is the one that matters on the field.' },
  CD: { from: 'c', to: 'd', name: 'the follower', inches: LINKS.follower, job: 'It swings around the second fixed joint and keeps the coupler from flopping.' },
  DA: { from: 'd', to: 'a', name: 'the frame', inches: LINKS.ground, job: 'It never moves: it is the distance between the two joints bolted to the robot.' },
};

/** Walk the loop joint to joint, from the motor: each link's length, in the order LinkLengths takes them. */
export function NameTheLinks(): JSX.Element {
  const [position, setPosition] = useState(110);
  const [pick, setPick] = useState<Name>('AB');
  const j = joints(position);
  const w = WHICH[pick];
  const [p, q] = [at(j[w.from]), at(j[w.to])];
  const label = (point: XY, n: string, dx: number, dy: number) => <Text x={at(point)[0] + dx} y={at(point)[1] + dy} text={n} bold color="#e8e8e8" />;
  return (
    <Frame>
      <svg viewBox="0 20 330 180" className={s.art} role="img" aria-label="The intake's four-bar linkage from the side, with its joints lettered A at the motor, B, C and D at the second fixed joint. The link you pick is drawn in orange with its length.">
        <Linkage position={position} />
        <path d={`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`} stroke={ORANGE} strokeWidth="7" strokeLinecap="round" opacity="0.85" />
        {label(j.a, 'A', -18, 6)}
        {label(j.b, 'B', -6, -12)}
        {label(j.c, 'C', 8, -8)}
        {label(j.d, 'D', 10, 14)}
        <Text x={6} y={36} text={`${pick}: ${w.inches} in`} bold color={ORANGE} />
      </svg>
      <Choice<Name> label="Link" options={[['AB', 'AB'], ['BC', 'BC'], ['CD', 'CD'], ['DA', 'DA']]} value={pick} set={setPick} code />
      <Slide name="Crank" min={IN} max={DOWN} value={position} set={setPosition} says={`${position}°`} />
      <Say>{`${pick} is ${w.name}, ${w.inches} inches whatever the angle. ${w.job}`}</Say>
    </Frame>
  );
}
