import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const A = { d: 2, v: 150 };
const B = { d: 4, v: 190 };
const X = (p: number) => 40 + p * 250;
/** A lookup between two rows is two jobs: how far between the keys, then that far between the values. */
export function TwoJobs(): JSX.Element {
  const [d, setD] = useState(2.5);
  const part = (d - A.d) / (B.d - A.d);
  const v = A.v + part * (B.v - A.v);
  const bar = (y: number, from: string, to: string, color: string, name: string, now: string) => (
    <g>
      <Text x={X(0)} y={y - 16} text={name} bold />
      <rect x={X(0)} y={y} width={X(1) - X(0)} height="14" rx="4" fill="#34373d" stroke={DIM} />
      <rect x={X(0)} y={y} width={(X(1) - X(0)) * part} height="14" rx="4" fill={color} />
      <circle cx={X(part)} cy={y + 7} r="9" fill={color} stroke="#fff" strokeWidth="2" />
      <Text x={X(0)} y={y + 32} text={from} middle />
      <Text x={X(1)} y={y + 32} text={to} middle />
      <Text x={X(1)} y={y - 16} text={now} end bold color="#fff" />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 216" className={s.art} role="img" aria-label="Two bars, one above the other. The first goes between two measured distances, and shows what part of the way between them the robot is. The second goes between their flywheel speeds, filled to the same part.">
        {bar(32, `${A.d} m`, `${B.d} m`, BLUE, '1. Where between the keys?', `${d.toFixed(1)} m`)}
        <path d={`M${X(part)} 66V88m-6 -8l6 9l6 -9`} fill="none" stroke={INK} strokeWidth="2" />
        <Text x={165} y={112} text={part.toFixed(2)} middle bold color="#fff" />
        <path d={`M${X(part)} 100V142`} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 4" />
        {bar(166, `${A.v} rad/s`, `${B.v} rad/s`, GREEN, '2. Blend the values', `${v.toFixed(0)} rad/s`)}
      </svg>
      <Slide name="Distance" min={A.d} max={B.d} step={0.1} value={d} set={setD} says={`${d.toFixed(1)} m`} />
      <Say>The first job turns a distance into a number from 0 to 1. The second turns that number into a speed. The map picks the two rows by itself.</Say>
    </Frame>
  );
}
