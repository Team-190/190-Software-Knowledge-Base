import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const SETS = { mixed: [3, -1, 7, 2], negative: [-5, -2, -9, -4] } as const;
type Nums = keyof typeof SETS;
type Start = 'zero' | 'first';
const MONO = 'var(--ifm-font-family-monospace)';

/** Keep the best so far. Starting at 0 breaks when every number is negative. */
export function MaxWalk(): JSX.Element {
  const [set, setSet] = useState<Nums>('negative');
  const [start, setStart] = useState<Start>('zero');
  const xs = SETS[set];
  let best = start === 'zero' ? 0 : xs[0];
  const after = xs.map((x) => (best = Math.max(best, x)));
  const right = Math.max(...xs);
  const wrong = best !== right;
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Nums> label="Numbers" options={[['mixed', '3 -1 7 2'], ['negative', '-5 -2 -9 -4']]} value={set} set={setSet} code />
        <Choice<Start> label="best starts at" options={[['zero', 'best = 0'], ['first', 'best = numbers[0]']]} value={start} set={setStart} code />
      </div>
      <svg viewBox="0 0 330 140" className={s.art} role="img" aria-label="The numbers in a row, and under each one the best so far after looking at it. The loop keeps the bigger of best and each number. Starting best at 0 gives 0 when every number is negative, a number that isn't even in the list. Starting at the first number always works.">
        <Text x={8} y={18} text="x" color={DIM} />
        <Text x={8} y={74} text="best" color={DIM} />
        <text x={60} y={74} fill={DIM} fontSize="12" fontFamily={MONO} textAnchor="middle">
          {start === 'zero' ? 0 : xs[0]}
        </text>
        {xs.map((x, k) => (
          <g key={k}>
            <rect x={90 + k * 58} y={4} width={48} height={24} rx="4" fill="#26282c" stroke={x === right ? GREEN : DIM} />
            <text x={114 + k * 58} y={21} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
              {x}
            </text>
            <text x={114 + k * 58} y={74} textAnchor="middle" fill={after[k] === x ? BLUE : DIM} fontSize="13" fontWeight={after[k] === x ? 700 : 400} fontFamily={MONO}>
              {after[k]}
            </text>
          </g>
        ))}
        <text x={8} y={122} fill={wrong ? ORANGE : GREEN} fontSize="14" fontWeight="700" fontFamily={MONO}>
          {`max = ${best}${wrong ? `  (should be ${right})` : ''}`}
        </text>
      </svg>
      <Say>{wrong ? '0 is bigger than every number here, so it’s never replaced, and it isn’t one of the numbers.' : 'Each number either beats the best so far or doesn’t. The first number is always a fair start.'}</Say>
    </Frame>
  );
}
