import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

const TOP = 1.4; // seconds the elevator takes, made up

/** A state is a pose plus an action. Run the action before the pose is reached, and the coral goes out at the wrong height. */
export function NotUntilThere(): JSX.Element {
  const [early, setEarly] = useState(false);
  const [t, setT] = useState(0);
  const box = useFrames((dt) => setT((x) => (x > TOP + 1.4 ? 0 : x + dt)));
  const k = Math.min(1, t / TOP);
  const h = k * k * (3 - 2 * k);
  const out = early ? 0.15 : TOP; // when the rollers start
  const leftAt = early ? 0.15 / TOP : 1;
  const flying = t > out;
  const y = (v: number) => 180 - v * 140;
  const leftH = leftAt * leftAt * (3 - 2 * leftAt);
  const fly = Math.min(1, (t - out) / 0.8);
  return (
    <Frame box={box}>
      <Check label="Run the rollers as soon as the edge starts" on={early} set={setEarly} />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="An elevator carries coral up to the top branch of the reef. If the rollers run when the move starts, the coral leaves near the bottom and falls short; if they run on arrival, it goes onto the branch.">
        <path d="M100 30V186M140 30V186" stroke={DIM} strokeWidth="4" />
        <rect x="96" y={y(h) - 8} width="48" height="16" rx="3" fill="#3987e5" />
        <path d={`M250 ${y(1)}H300M250 ${y(1)}l-14 6`} stroke={INK} strokeWidth="4" />
        <Text x={300} y={y(1) - 10} text="L4" end color={INK} />
        {!flying && <rect x="126" y={y(h) - 16} width="26" height="8" rx="4" fill="#f2f2f2" />}
        {flying && <rect x={126 + fly * (early ? 50 : 110)} y={y(leftH) - 16 + (early ? fly * (y(0) - y(leftH)) : 0)} width="26" height="8" rx="4" fill="#f2f2f2" />}
        <path d="M40 188H320" stroke={DIM} strokeWidth="2" />
        <Text x={6} y={18} text={early ? 'rollers ran at 0.15 s' : `rollers ran on arrival, ${TOP} s`} bold color={early ? ORANGE : GREEN} />
      </svg>
      <Say>{early ? 'The rollers ran while the elevator was still at the bottom. The coral is on the floor.' : 'The action waits for the pose. Then the coral goes onto the branch.'}</Say>
    </Frame>
  );
}
