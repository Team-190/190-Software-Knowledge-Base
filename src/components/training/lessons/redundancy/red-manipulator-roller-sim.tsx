import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const FREE = 52; // rad/s per volt, made up

/** A real battery can't give more than 12 V. A simulator will happily spin at whatever it's asked, unless you clamp it. */
export function NoMoreThanTwelve(): JSX.Element {
  const [asked, setAsked] = useState(16);
  const [clamp, setClamp] = useState(false);
  const real = Math.min(12, asked);
  const sim = clamp ? real : asked;
  const X = (t: number) => 30 + t * 140;
  const Y = (w: number) => 150 - w * 0.13;
  const curve = (v: number) => Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${X(i * 0.05).toFixed(1)} ${Y(v * FREE * (1 - Math.exp(-i * 0.05 * 6))).toFixed(1)}`).join('');
  return (
    <Frame>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The roller's speed over two seconds, as the real robot and the simulator would spin it. Asked for more than 12 volts, the real roller tops out; the unclamped simulator keeps going faster.">
        <path d={`M${X(0)} ${Y(0)}H${X(2)}M${X(0)} ${Y(0)}V20`} stroke={DIM} />
        <path d={curve(real)} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 4" />
        <path d={curve(sim)} fill="none" stroke={sim === real ? BLUE : ORANGE} strokeWidth="3" />
        <Text x={X(2)} y={Y(real * FREE) + 16} text="real robot" end color={INK} />
        <Text x={X(2)} y={Y(sim * FREE) - 8} text={`sim: ${(sim * FREE).toFixed(0)} rad/s`} end bold color={sim === real ? BLUE : ORANGE} />
        <Text x={X(0)} y={14} text="roller speed" />
      </svg>
      <Slide name="Asked for" min={0} max={16} value={asked} set={setAsked} says={`${asked} V`} />
      <Check label="Clamp to ±12 V" on={clamp} set={setClamp} />
      <Say>{asked <= 12 ? 'Up to 12 V, the battery can give it, and both agree.' : clamp ? 'Clamped: the sim gets what the battery could give, and agrees with the robot.' : 'The sim spins faster than the robot ever could. Code that works in sim might not on the field.'}</Say>
    </Frame>
  );
}
