import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { at, DOWN, IN, joints, LINKS, rad, type XY } from './fourbar';

const ROWS = [
  ['Crank', BLUE, LINKS.crank],
  ['Coupler', '#8fbcf2', LINKS.coupler],
  ['Follower', INK, LINKS.follower],
  ['Ground', DIM, LINKS.ground],
] as const;
const tidy = (d: number) => ((((Math.round(d) + 180) % 360) + 360) % 360) - 180;

/** Every ligament is drawn from the one before it, so it needs the bend, not the direction. */
export function BendNotDirection(): JSX.Element {
  const [position, setPosition] = useState(110);
  const [bend, setBend] = useState(false);
  const { crank, coupler, follower, ground } = joints(position).angles;
  const real = [crank, coupler, follower, ground];
  const given = real.map((a, i) => (bend && i ? a - real[i - 1] : a));
  let end: XY = [0, 0];
  let facing = 0;
  const pieces = ROWS.map(([, color, length], i) => {
    facing += given[i];
    const from = end;
    end = [from[0] + length * Math.cos(rad(facing)), from[1] + length * Math.sin(rad(facing))];
    return { from, to: end, color };
  });
  // Half size, so the broken one still fits.
  const spot = (p: XY) => at([p[0] * 0.8 + 2, p[1] * 0.8 - 1.5]).map((v) => v.toFixed(1)).join(' ');
  const gap = Math.hypot(...end) > 0.5;
  return (
    <Frame>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The four ligaments drawn end to end, the way Mechanism2d draws them. When each gets its own direction, the shape falls apart. When each gets its direction minus the one before it, the shape closes.">
        <g fill="none" strokeLinecap="round">
          {pieces.map((p, i) => (
            <path key={i} d={`M${spot(p.from)}L${spot(p.to)}`} stroke={p.color} strokeWidth="6" />
          ))}
        </g>
        <circle cx={spot([0, 0]).split(' ')[0]} cy={spot([0, 0]).split(' ')[1]} r="6" fill={BLUE} stroke="#fff" strokeWidth="2" />
        {gap && <circle cx={spot(end).split(' ')[0]} cy={spot(end).split(' ')[1]} r="8" fill="none" stroke={ORANGE} strokeWidth="2.5" />}
        <Text x={6} y={16} text={gap ? 'doesn’t close' : 'closes'} bold color={gap ? ORANGE : '#9be3c0'} />
      </svg>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Link</th>
            <th>It points at</th>
            <th>You set</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([name], i) => (
            <tr key={name}>
              <th>{name}</th>
              <td>{tidy(real[i])}°</td>
              <td>
                <strong>{tidy(given[i])}°</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Slide name="Crank" min={IN} max={DOWN} value={position} set={setPosition} says={`${position}°`} />
      <Check label="Take away the link before it" on={bend} set={setBend} />
      <Say>{bend ? 'Each ligament gets only the bend at its joint, so the drawing matches the real linkage.' : 'Each ligament starts out pointing the same way as the one before it, then turns by what you set. So the turns pile up.'}</Say>
    </Frame>
  );
}
