import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { at, DOWN, IN, joints, LINKS, type XY } from './fourbar';

/** Walk along one link at a time. Each step is a piece sideways (cos) and a piece up (sin), from wherever you are. */
export function WalkTheLinks(): JSX.Element {
  const [position, setPosition] = useState(95);
  const [from, setFrom] = useState(true);
  const j = joints(position);
  const step: XY = [j.c[0] - j.b[0], j.c[1] - j.b[1]];
  const three: XY = from ? j.c : step;
  const start: XY = from ? j.b : j.a;
  const leg = (a: XY, b: XY, color: string) => {
    const [p, q] = [at(a), at(b)];
    return <path d={`M${p[0]} ${p[1]}H${q[0]}V${q[1]}`} fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 4" />;
  };
  const dot = (p: XY, n: string, color: string, dx = 9, dy = -8) => (
    <g>
      <circle cx={at(p)[0]} cy={at(p)[1]} r="5" fill="#26282c" stroke={color} strokeWidth="2.5" />
      <Text x={at(p)[0] + dx} y={at(p)[1] + dy} text={n} bold color={color} />
    </g>
  );
  const n = (v: number) => (Math.round(v * 10) / 10 + 0).toFixed(1).replace('-', '−');
  return (
    <Frame>
      <svg viewBox="0 20 330 180" className={s.art} role="img" aria-label="Three arrows walk from joint to joint: crank, coupler and follower. The crank's and the coupler's arrows each have a dashed sideways piece and a dashed up or down piece. If the coupler's step starts at joint 1 instead of joint 2, the linkage falls apart.">
        <g>
          <Arrow from={at(j.a)} to={at(j.d)} color={DIM} width={4} />
          {leg(j.a, j.b, BLUE)}
          {leg(start, three, '#8fbcf2')}
          <Arrow from={at(j.a)} to={at(j.b)} color={BLUE} width={4} />
          <Arrow from={at(start)} to={at(three)} color="#8fbcf2" width={4} />
          <Arrow from={at(three)} to={at(j.d)} color={from ? INK : ORANGE} width={4} dashed={!from} />
        </g>
        {dot(j.a, '1', BLUE, -16, 5)}
        {dot(j.b, '2', BLUE, -4, -10)}
        {dot(three, '3', from ? GREEN : ORANGE)}
        {dot(j.d, '4', INK, 8, 14)}
      </svg>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Step</th>
            <th>sideways</th>
            <th>up</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>1 → 2, crank</th>
            <td>{n(j.b[0])} in</td>
            <td>{n(j.b[1])} in</td>
          </tr>
          <tr data-on={!from || undefined}>
            <th>{from ? '2 → 3' : '1 → 3?'}, coupler</th>
            <td>{n(step[0])} in</td>
            <td>{n(step[1])} in</td>
          </tr>
        </tbody>
      </table>
      <Slide name="Crank" min={IN} max={DOWN} value={position} set={setPosition} says={`${position}°`} />
      <Check label="Start the second step where the first one ended" on={from} set={setFrom} />
      <Say>{from ? `Joint 3 is both steps added up: ${n(j.c[0])} in sideways, ${n(j.c[1])} in up.` : `sin and cos only tell you how far one ${LINKS.coupler.toFixed(1)}-inch link goes. Nothing says where it starts, so it started at joint 1.`}</Say>
    </Frame>
  );
}
