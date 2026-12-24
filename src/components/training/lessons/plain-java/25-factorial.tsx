import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const fact = (n: number) => {
  let r = 1n;
  for (let i = 2n; i <= BigInt(n); i++) r *= i;
  return r;
};
const INT_MAX = 2n ** 31n - 1n;
const LONG_MAX = 2n ** 63n - 1n;
/** What Java's int or long would hold: the true value, wrapped around. */
const wrap = (v: bigint, bits: bigint) => BigInt.asIntN(Number(bits), v);
const H = (v: bigint) => 150 - (Math.log10(Number(v)) / 25) * 130;

/** n! grows so fast that an int overflows at 13! and a long at 21!, with no error. */
export function FactorialGrowth(): JSX.Element {
  const [n, setN] = useState(13);
  const v = fact(n);
  const asInt = wrap(v, 32n);
  const asLong = wrap(v, 64n);
  return (
    <Frame>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="Bars for 0 factorial up to 22 factorial, each a step taller on a scale where each line is ten times the last. Two lines cross the chart: the biggest int and the biggest long. Bars above a line don't fit that type. Below, what an int and a long would hold for the chosen n: the right answer while it fits, and a wrong, wrapped-around number after.">
        {Array.from({ length: 23 }, (_, k) => k).map((k) => {
          const f = fact(k);
          const x = 8 + k * 14;
          return <rect key={k} x={x} y={H(f)} width={10} height={150 - H(f) + 1} fill={k === n ? BLUE : f > LONG_MAX ? ORANGE : DIM} opacity={k === n ? 1 : 0.6} />;
        })}
        <path d={`M4 ${H(INT_MAX)}H326`} stroke={GREEN} strokeDasharray="4 3" />
        <Text x={326} y={H(INT_MAX) - 4} text="biggest int" end color={GREEN} />
        <path d={`M4 ${H(LONG_MAX)}H326`} stroke={ORANGE} strokeDasharray="4 3" />
        <Text x={8} y={H(LONG_MAX) - 4} text="biggest long" color={ORANGE} />
        <Text x={8} y={168} text={`int:  ${asInt}${asInt === v ? '' : '  (wrong)'}`} color={asInt === v ? GREEN : ORANGE} />
        <Text x={8} y={184} text={`long: ${asLong}${asLong === v ? '' : '  (wrong)'}`} color={asLong === v ? GREEN : ORANGE} />
      </svg>
      <Slide name="n" min={0} max={22} value={n} set={setN} says={`${n}! = ${v}`} />
      <Say>{n <= 12 ? 'Fits in an int and a long.' : n <= 20 ? 'Too big for an int: it wraps around to a wrong number, with no error. A long still fits.' : 'Too big even for a long. That’s why fact stops at MAX_FACTORIAL, 20.'}</Say>
    </Frame>
  );
}
