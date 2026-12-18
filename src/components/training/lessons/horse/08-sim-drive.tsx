import { useState, type JSX } from 'react';
import { Arrow, BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

type Order = 'right' | 'swapped';
type Move = 'forward' | 'spin';
/** Corners from above, nose up: where each is, and which way its wheel has to go to spin the robot to the left. */
const CORNERS = [
  { name: 'front left', at: [100, 78], spin: [-0.73, 0.69] },
  { name: 'front right', at: [230, 78], spin: [-0.73, -0.69] },
  { name: 'back left', at: [100, 188], spin: [0.73, 0.69] },
  { name: 'back right', at: [230, 188], spin: [0.73, -0.69] },
] as const;

/** The constructor takes corners by order. Swap two, and driving straight still looks fine, but spinning doesn't. */
export function CornerOrder(): JSX.Element {
  const [order, setOrder] = useState<Order>('right');
  const [move, setMove] = useState<Move>('forward');
  const swapped = order === 'swapped';
  // What each corner's wheel is told, after the swap.
  const given = swapped ? [1, 0, 2, 3] : [0, 1, 2, 3];
  const bad = (i: number) => move === 'spin' && given[i] !== i;
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Order> label="Order" options={[['right', 'Right order'], ['swapped', 'Two swapped']]} value={order} set={setOrder} />
        <Choice<Move> label="Move" options={[['forward', 'Drive forward'], ['spin', 'Spin left']]} value={move} set={setMove} />
      </div>
      <svg viewBox="0 0 330 226" className={s.art} role="img" aria-label="The robot from above with a wheel at each corner, numbered in the order the constructor wants: 1 front left, 2 front right, 3 back left, 4 back right. With 1 and 2 swapped, driving forward looks the same. When spinning, the two front wheels push against the back ones.">
        <path d="M100 60H230V206H100Z" fill="#34373d" stroke={INK} strokeWidth="2.5" />
        <path d="M152 52l13 -16l13 16z" fill={BLUE} />
        <Text x={165} y={28} text="front" middle />
        <Text x={165} y={116} text="Gyro" middle bold />
        <Text x={165} y={132} text="(does nothing)" middle />
        {CORNERS.map(({ name, at: [x, y] }, i) => {
          const [dx, dy] = move === 'forward' ? [0, -1] : CORNERS[given[i]].spin;
          const turn = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
          const color = bad(i) ? ORANGE : GREEN;
          return (
            <g key={name}>
              <g transform={`translate(${x} ${y}) rotate(${turn})`}>
                <rect x="-10" y="-21" width="20" height="42" rx="5" fill="#1e1e1e" stroke={color} strokeWidth="3" />
              </g>
              <Arrow from={[x, y]} to={[x + dx * 42, y + dy * 42]} color={color} width={3.5} />
              <circle cx={i % 2 ? 278 : 52} cy={y} r="12" fill={given[i] !== i ? ORANGE : '#1c5cab'} stroke="#fff" strokeWidth="1.5" />
              <text x={i % 2 ? 278 : 52} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">
                {given[i] + 1}
              </text>
              <Text x={i % 2 ? 278 : 52} y={y + 30} text={name} middle />
            </g>
          );
        })}
      </svg>
      <p className={s.say} aria-live="polite">
        {!swapped
          ? move === 'forward'
            ? 'Each wheel gets its own corner’s directions.'
            : 'To spin, every corner needs to go a different way.'
          : move === 'forward'
            ? 'Looks fine! Going straight, all four wheels get the same directions, so nobody notices.'
            : 'The front wheels got each other’s directions. They fight the back ones.'}
      </p>
    </Frame>
  );
}
