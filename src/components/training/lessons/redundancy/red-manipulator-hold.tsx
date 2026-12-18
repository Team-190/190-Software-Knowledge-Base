import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const fit = (x: number) => (x <= 20 ? -0.0003 * x ** 3 + 0.0124286 * x ** 2 - 0.241071 * x + 4.00643 : 0.0005 * x ** 2 - 0.1015 * x + 3.7425);
const LOW = 0.1;
const HIGH = 12 / 1.5;

/** The team's measured curve: how hard to squeeze, for how hard the roller is already working. Kept between two limits. */
export function SqueezeCurve(): JSX.Element {
  const [amps, setAmps] = useState(10);
  const raw = 1.25 * fit(amps);
  const volts = Math.min(HIGH, Math.max(LOW, raw));
  const X = (a: number) => 34 + a * 4.6;
  const Y = (v: number) => 150 - v * 15;
  const line = Array.from({ length: 61 }, (_, a) => `${a ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(1.25 * fit(a)).toFixed(1)}`).join('');
  return (
    <Frame>
      <svg viewBox="0 0 330 176" className={s.art} role="img" aria-label="A curve of the hold voltage against the roller's current, with dashed limits at 0.1 and 8 volts. A dot shows the current reading and the voltage used.">
        <path d={`M${X(0)} ${Y(0)}H${X(60)}M${X(0)} ${Y(0)}V10`} stroke={DIM} />
        <path d={`M${X(0)} ${Y(HIGH)}H${X(60)}M${X(0)} ${Y(LOW)}H${X(60)}`} stroke={ORANGE} strokeDasharray="4 4" />
        <path d={line} fill="none" stroke={BLUE} strokeWidth="2.5" />
        <circle cx={X(amps)} cy={Y(volts)} r="6" fill="#fff" />
        <Text x={X(60)} y={Y(HIGH) - 5} text="8 V" end color={ORANGE} />
        <Text x={X(60)} y={Y(LOW) - 5} text="0.1 V" end color={ORANGE} />
        <Text x={X(60)} y={170} text="roller current" end color={INK} />
        <Text x={X(0) + 6} y={22} text={`hold: ${volts.toFixed(2)} V`} bold color={volts !== raw ? ORANGE : GREEN} />
      </svg>
      <Slide name="Current" min={0} max={60} value={amps} set={setAmps} says={`${amps} A`} />
      <Say>{raw < LOW ? 'The curve dips under the lower limit here, so it’s held at 0.1 V: never let go completely.' : raw > HIGH ? 'Over the top limit: held at 8 V.' : 'The more the roller already works against the ball, the less extra squeeze it needs.'}</Say>
    </Frame>
  );
}
