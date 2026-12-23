import { useState, type JSX } from 'react';
import { ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { at, DOWN, IN, joints, Linkage, type XY } from '../rebuilt_2026/fourbar';

type Name = 'AB' | 'BC' | 'CD' | 'DA';
/** DoomSpiral's CAD lengths. The drawing is the shared four-bar, which is within half an inch of these. */
const WHICH: Record<Name, { from: 'a' | 'b' | 'c' | 'd'; to: 'a' | 'b' | 'c' | 'd'; name: string; inches: number; job: string }> = {
  AB: { from: 'a', to: 'b', name: 'the crank', inches: 6.94305, job: 'The motor turns it, so its angle is the one the code sets.' },
  BC: { from: 'b', to: 'c', name: 'the coupler', inches: 8.809879, job: 'The roller rides on it. Its path is what the field sees.' },
  CD: { from: 'c', to: 'd', name: 'the follower', inches: 8.284456, job: 'It turns about the second bolted joint and steadies the coupler.' },
  DA: { from: 'd', to: 'a', name: 'the frame', inches: 6.4213032, job: 'It never moves. It is the gap between the two joints bolted to the robot.' },
};

/** Go around the loop from the motor. Each link has a length, and LinkLengths wants them in this order. */
export function NameTheLinks(): JSX.Element {
  const [position, setPosition] = useState(100);
  const [pick, setPick] = useState<Name>('AB');
  const j = joints(position);
  const w = WHICH[pick];
  const [p, q] = [at(j[w.from]), at(j[w.to])];
  const label = (point: XY, n: string, dx: number, dy: number) => <Text x={at(point)[0] + dx} y={at(point)[1] + dy} text={n} bold color="#e8e8e8" />;
  return (
    <Frame>
      <svg viewBox="0 20 330 180" className={s.art} role="img" aria-label="DoomSpiral's four-bar intake from the side. The joints are lettered: A at the motor, then B, C, and D at the second bolted joint. The link you pick is orange, with its length.">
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
      <Say>{`${pick} is ${w.name}. It stays ${w.inches} inches long at every angle. ${w.job}`}</Say>
    </Frame>
  );
}
