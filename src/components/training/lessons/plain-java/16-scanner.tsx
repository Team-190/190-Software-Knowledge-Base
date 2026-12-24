import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const TYPED = ['  2 + 3  ', 'help'];
const MONO = 'var(--ifm-font-family-monospace)';

/** Each nextLine takes one typed line; hasNextLine says whether there is one. */
export function ScannerReads(): JSX.Element {
  const [read, setRead] = useState(0);
  const more = read < TYPED.length;
  const last = read === 0 ? undefined : read <= TYPED.length ? TYPED[read - 1].trim() : null;
  return (
    <Frame>
      <div className={s.controls}>
        <button type="button" className="button button--primary button--sm" onClick={() => setRead(read + 1)} disabled={read > TYPED.length}>
          readLine()
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => setRead(0)}>
          Start again
        </button>
      </div>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="What was typed, as a queue of lines waiting to be read, and the end of the input after them. Each readLine takes the first line off the queue and gives it back without the spaces at its ends. When the queue is empty, hasNextLine is false and readLine gives back null.">
        <Text x={8} y={16} text="Waiting to be read" color={DIM} />
        {TYPED.map((t, i) => (
          <g key={t} opacity={i < read ? 0.25 : 1}>
            <rect x={6 + i * 112} y={24} width={104} height={28} rx="4" fill="#26282c" stroke={BLUE} />
            <text x={14 + i * 112} y={43} fill={INK} fontSize="12" fontFamily={MONO} xmlSpace="preserve">
              {`"${t.replaceAll(' ', '·')}"`}
            </text>
          </g>
        ))}
        <rect x={230} y={24} width={94} height={28} rx="4" fill="none" stroke={DIM} strokeDasharray="4 3" />
        <Text x={277} y={43} text="end of input" middle color={DIM} />
        <text x={8} y={86} fill={INK} fontSize="12" fontFamily={MONO}>
          in.hasNextLine() is <tspan fill={more ? GREEN : ORANGE} fontWeight="700">{String(more)}</tspan>
        </text>
        <Text x={8} y={118} text="readLine() gave back" color={DIM} />
        <text x={8} y={142} fill={last === null ? ORANGE : GREEN} fontSize="14" fontWeight="700" fontFamily={MONO}>
          {last === undefined ? '(press readLine)' : last === null ? 'null' : `"${last}"`}
        </text>
        <Text x={8} y={164} text="· is a space" color={DIM} />
      </svg>
      <Say>{last === null ? 'Nothing left: hasNextLine said false, so readLine gives back null instead of waiting forever.' : last ? 'One line, gone from the queue, without its spaces at the ends (trim).' : 'Each readLine prints the prompt and takes one line.'}</Say>
    </Frame>
  );
}
