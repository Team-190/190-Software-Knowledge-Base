import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Which = 'some' | 'none';
const LINES = ['2 + 3', 'x = 4', 'sqrt(x)'];
const MONO = 'var(--ifm-font-family-monospace)';

/** A for-each gives the lines; a counter of your own gives their numbers. */
export function NumberedHistory(): JSX.Element {
  const [which, setWhich] = useState<Which>('some');
  const lines = which === 'some' ? LINES : [];
  return (
    <Frame>
      <Choice<Which> label="History" options={[['some', 'Three lines'], ['none', 'Empty']]} value={which} set={setWhich} />
      <svg viewBox="0 0 330 140" className={s.art} role="img" aria-label="On the left, the list of lines in the history. On the right, what history prints: each line with its number in front, starting from 1. The counter goes up by one each time round. An empty history prints one line that says so.">
        <Text x={8} y={16} text="the list" color={DIM} />
        {lines.map((l, k) => (
          <g key={l}>
            <rect x={6} y={24 + k * 34} width={110} height={28} rx="4" fill="#26282c" stroke={BLUE} />
            <text x={14} y={43 + k * 34} fill={INK} fontSize="12" fontFamily={MONO}>
              {l}
            </text>
          </g>
        ))}
        {!lines.length && <Text x={8} y={42} text="(empty)" color={DIM} />}
        <Text x={140} y={16} text="history prints" color={DIM} />
        <rect x={136} y={24} width={188} height={104} rx="4" fill="#111" stroke={DIM} />
        {lines.length ? (
          lines.map((l, k) => (
            <text key={l} x={146} y={46 + k * 30} fill={INK} fontSize="12" fontFamily={MONO}>
              <tspan fill={GREEN} fontWeight="700">{k + 1}</tspan>
              {`: ${l}`}
            </text>
          ))
        ) : (
          <text x={146} y={46} fill={INK} fontSize="12" fontFamily={MONO}>
            (nothing yet)
          </text>
        )}
      </svg>
      <Say>{lines.length ? 'The list counts from 0, but people count from 1: your counter starts at 1 and goes up each time round.' : 'Printing nothing would look broken. An empty history says so.'}</Say>
    </Frame>
  );
}
