import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type How = 'while' | 'if';
const MONO = 'var(--ifm-font-family-monospace)';
const LINES = ['2 + 3', 'x = 4', 'mean 1 2', 'sqrt(9)', '7 / 2', 'm+', 'fact 5', 'pi * 2'];

/** add puts a line at the end; while there are too many, remove(0) drops the oldest. */
export function HistoryList(): JSX.Element {
  const [how, setHow] = useState<How>('while');
  const [lines, setLines] = useState<string[]>(['2 + 3', 'x = 4']);
  const [max, setMax] = useState(4);
  const [dropped, setDropped] = useState<string[]>([]);
  const [n, setN] = useState(2);
  const add = () => {
    const next = [...lines, LINES[n % LINES.length]];
    const gone: string[] = [];
    if (how === 'while') while (next.length > max) gone.push(next.shift()!);
    else if (next.length > max) gone.push(next.shift()!);
    setLines(next);
    setDropped(gone);
    setN(n + 1);
  };
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<How> label="Drop with" options={[['while', 'while'], ['if', 'if']]} value={how} set={setHow} code />
        <button type="button" className="button button--primary button--sm" onClick={add}>
          add(...)
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => setMax(max === 4 ? 2 : 4)}>
          keep {max === 4 ? 2 : 4}
        </button>
      </div>
      <svg viewBox="0 0 330 120" className={s.art} role="img" aria-label="The history as a row of boxes, oldest on the left. Adding puts a box on the right. When there are more than the most it keeps, the oldest is removed from the left. If the most it keeps gets smaller, while removes as many as needed, but if removes only one each time.">
        <Text x={8} y={16} text={`lines: size ${lines.length}, keeps ${max}`} color={lines.length > max ? ORANGE : DIM} bold={lines.length > max} />
        {lines.map((l, k) => (
          <g key={`${n}-${k}`}>
            <rect x={6 + k * 80} y={28} width={74} height={30} rx="4" fill="#26282c" stroke={k >= max ? ORANGE : BLUE} strokeWidth="2" />
            <text x={43 + k * 80} y={48} textAnchor="middle" fill={INK} fontSize="11" fontFamily={MONO}>
              {l}
            </text>
            <Text x={43 + k * 80} y={74} text={`[${k}]`} middle color={DIM} />
          </g>
        ))}
        {dropped.length > 0 && <Text x={8} y={106} text={`remove(0) dropped: ${dropped.join(', ')}`} color={ORANGE} />}
      </svg>
      <Say>{lines.length > max ? 'Still too long: if only drops one line per add. while keeps going until it fits.' : 'Every add goes on the end; the oldest is always at index 0.'}</Say>
    </Frame>
  );
}
