import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const X = (v: number) => 165 + v * 36;

/** (long) x cuts off the decimals, toward zero. x is whole when that changes nothing. */
export function CastCut(): JSX.Element {
  const [x, setX] = useState(3.9);
  const cut = Math.trunc(x);
  const whole = cut === x;
  return (
    <Frame>
      <svg viewBox="0 0 330 140" className={s.art} role="img" aria-label="A number line from -4 to 4. x is a blue mark, and (long) x is a green mark: x with its decimals cut off, which always moves it toward zero. When the two marks are in the same place, x is whole.">
        <path d={`M${X(-4.3)} 70H${X(4.3)}`} stroke={DIM} strokeWidth="1.5" />
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => (
          <g key={n}>
            <path d={`M${X(n)} 64v12`} stroke={DIM} />
            <Text x={X(n)} y={94} text={String(n)} middle />
          </g>
        ))}
        <circle cx={X(x)} cy={70} r="7" fill={BLUE} />
        <Text x={X(x)} y={48} text={`x = ${x.toFixed(1)}`} middle color={BLUE} bold />
        {!whole && <Arrow from={[X(x), 78]} to={[X(cut) + (x > 0 ? 8 : -8), 108]} color={ORANGE} width={2} />}
        <circle cx={X(cut)} cy={whole ? 70 : 112} r="6" fill={GREEN} />
        <Text x={X(cut)} y={134} text={`(long) x = ${cut}`} middle color={GREEN} bold />
      </svg>
      <Slide name="x" min={-4} max={4} step={0.1} value={x} set={(v) => setX(Math.round(v * 10) / 10)} says={x.toFixed(1)} />
      <Say>{whole ? `${x.toFixed(1)} cast to a long is ${cut}: nothing changed, so x is whole.` : `The cast cuts the decimals off, toward zero: ${x.toFixed(1)} becomes ${cut}${x < 0 ? ', not ' + Math.floor(x) : ''}. It doesn’t round.`}</Say>
    </Frame>
  );
}
