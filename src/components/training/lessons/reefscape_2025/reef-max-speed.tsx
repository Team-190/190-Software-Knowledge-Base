import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { useClock } from '../rebuilt_2026/trip';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { LONG, RED } from './field';

type Sent = 'stick' | 'scaled';
const K = 318 / LONG;

/** A full push is the number 1. Sent as it is, the drive reads it as one meter per second. */
export function OneMeansOne({ top }: { /** The robot's full speed, in m/s. */ top: number }): JSX.Element {
  const [sent, setSent] = useState<Sent>('stick');
  const { t, set, bar, box } = useClock(4);
  const speed = sent === 'stick' ? 1 : top;
  const far = Math.min(LONG - 1, 0.5 + speed * t);
  const x = (m: number) => 6 + m * K;
  return (
    <Frame box={box}>
      <Choice<Sent>
        label="What the drive is told"
        options={[['stick', 'The stick’s number'], ['scaled', 'Times top speed']]}
        value={sent}
        set={(v) => {
          setSent(v);
          set(0);
        }}
      />
      <svg viewBox="0 0 330 118" className={s.art} role="img" aria-label="The robot driving the length of the field with the stick pushed all the way. Told 1, it goes one meter per second and gets only a few meters. Told its top speed, it crosses the field.">
        <rect x={x(0)} y="28" width={LONG * K} height="60" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <path d={`M${x(0)} 28v60`} stroke={BLUE} strokeWidth="5" />
        <path d={`M${x(LONG)} 28v60`} stroke={RED} strokeWidth="5" />
        {[5, 10, 15].map((m) => (
          <g key={m}>
            <path d={`M${x(m)} 88v5`} stroke={DIM} strokeWidth="2" />
            <Text x={x(m)} y={107} text={`${m} m`} middle />
          </g>
        ))}
        <path d={`M${x(0.5)} 58H${x(far)}`} stroke={sent === 'stick' ? ORANGE : GREEN} strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
        <RobotTop x={x(far)} y={58} heading={0} size={11} />
        <Text x={6} y={16} text="Stick pushed all the way" />
        <Text x={324} y={16} text={`told: ${speed}`} end bold color="#fff" />
      </svg>
      {bar}
      <Say>{sent === 'stick' ? 'The drive doesn’t know about sticks. It reads 1 as one meter per second, about walking speed.' : 'Now a full push means full speed, and half a push means half of that.'}</Say>
    </Frame>
  );
}
