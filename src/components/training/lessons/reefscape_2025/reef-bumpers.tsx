import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Size = 'bumpers' | 'track' | 'y';
const K = 5.6; // drawing units per inch
const [CX, CY] = [165, 128];

/** Three sizes that are easy to mix up. Two go in the config, and one is what Tuner X wrote down. */
export function WhatToMeasure({ bumpers, track }: { /** Inches. */ bumpers: number; track: number }): JSX.Element {
  const [size, setSize] = useState<Size>('bumpers');
  const half = (bumpers * K) / 2;
  const w = (track * K) / 2;
  const span = (a: number, b: number, y: number, color: string) => (
    <path d={`M${CX + a} ${y - 6}v12M${CX + b} ${y - 6}v12M${CX + a} ${y}H${CX + b}`} stroke={color} strokeWidth="3" fill="none" />
  );
  return (
    <Frame>
      <Choice<Size> label="What to measure" options={[['bumpers', 'Bumper width'], ['track', 'Track width'], ['y', 'A wheel’s Y']]} value={size} set={setSize} />
      <svg viewBox="0 0 330 252" className={s.art} role="img" aria-label="The robot from above, nose up. Bumper width goes from outside to outside. Track width goes from the left wheels to the right wheels. A wheel's Y is only from the robot's middle to that wheel, half the track width.">
        <rect x={CX - half} y={CY - half} width={half * 2} height={half * 2} rx="10" fill="#1d3552" stroke={size === 'bumpers' ? ORANGE : BLUE} strokeWidth={size === 'bumpers' ? 8 : 5} />
        <path d={`M${CX - 12} ${CY - half + 24}l12 -13l12 13`} fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        {[-1, 1].flatMap((a) => [-1, 1].map((b) => <rect key={`${a}${b}`} x={CX + a * w - 5} y={CY + b * w - 13} width="10" height="26" rx="3" fill={size === 'bumpers' ? '#565a61' : INK} />))}
        
        <circle cx={CX} cy={CY} r="3.5" fill={INK} />
        {size === 'bumpers' && span(-half, half, 240, ORANGE)}
        {size === 'track' && span(-w, w, CY, GREEN)}
        {size === 'y' && span(-w, 0, CY, BLUE)}
        <Text x={CX} y={size === 'bumpers' ? 230 - 14 : CY + 24} text={size === 'bumpers' ? `${bumpers} in` : size === 'track' ? 'left wheel to right wheel' : 'middle to wheel'} middle bold color="#fff" />
      </svg>
      <Say>{size === 'bumpers' ? 'From outside to outside, bumpers on. This robot is square, so its length is the same.' : size === 'track' ? 'Between the middles of the left and right wheels. The bumpers don’t matter here.' : 'Tuner X wrote this one down for each module. How many of them fit in the track width?'}</Say>
    </Frame>
  );
}
