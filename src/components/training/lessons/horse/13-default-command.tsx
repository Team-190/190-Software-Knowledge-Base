import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, RobotTop, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Stick } from './drive';

const sign = (v: number) => (Math.abs(v) < 0.005 ? '0.00' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`);

/** What the controller reports for a push, next to what the drive needs to do the same thing. */
export function StickNumbers(): JSX.Element {
  const [left, setLeft] = useState<Point>({ x: 0, y: 0.8 });
  const [right, setRight] = useState<Point>({ x: 0, y: 0 });
  const [at, setAt] = useState({ x: 0, y: 0, turn: 0 });
  const box = useFrames((dt) => {
    const wrap = (v: number, by: number) => ((((v + by) % (2 * by)) + 2 * by) % (2 * by)) - by;
    setAt((p) => ({ x: wrap(p.x + left.x * dt * 45, 82), y: wrap(p.y + left.y * dt * 45, 82), turn: p.turn - right.x * dt * 120 }));
  });
  const rows: [string, string, number, string, number][] = [
    ['Left stick, forward and back', 'Left Y', -left.y, 'x (away from you)', left.y],
    ['Left stick, side to side', 'Left X', left.x, 'y (to your left)', -left.x],
    ['Right stick, side to side', 'Right X', right.x, 'turn (to the left)', -right.x],
  ];
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 168" className={s.art} role="img" aria-label="A controller with two sticks to push, and the robot from above doing what the driver means. The table below compares the number the controller reports with the number the drive needs.">
        <rect x="4" y="20" width="184" height="122" rx="34" fill="#2b2d31" stroke={INK} strokeWidth="2" />
        <Stick x={54} y={82} r={32} at={left} set={setLeft} label="Left stick" />
        <Stick x={140} y={82} r={32} at={right} set={setRight} flat label="Right stick" />
        <Text x={54} y={160} text="moves" middle />
        <Text x={140} y={160} text="turns" middle />
        <clipPath id="patch">
          <rect x="202" y="18" width="124" height="124" rx="4" />
        </clipPath>
        <rect x="202" y="18" width="124" height="124" rx="4" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <g clipPath="url(#patch)">
          <RobotTop x={264 + at.x} y={80 - at.y} heading={90 + at.turn} size={13} />
        </g>
        <path d="M204 142H324" stroke={BLUE} strokeWidth="4" />
        <Text x={264} y={160} text="you’re standing here" middle />
        <Text x={96} y={14} text="push the sticks" middle />
      </svg>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Controller says</th>
            <th>Drive needs</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([what, name, says, need, wants]) => (
            <tr key={name} data-on={Math.abs(says) > 0.005 || undefined} aria-label={what}>
              <td>
                {name}: <b>{sign(says)}</b>
              </td>
              <td>
                {need}: <b>{sign(wants)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}
