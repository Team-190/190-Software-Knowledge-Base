import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const TEXTS = [' 1  2.5 3', '4 5', ''] as const;
type T = (typeof TEXTS)[number];
type How = 'space' | 'spaces';
const MONO = 'var(--ifm-font-family-monospace)';

/** split cuts text at a pattern; then each piece becomes a number. Empty pieces can't. */
export function SplitParse(): JSX.Element {
  const [text, setText] = useState<T>(' 1  2.5 3');
  const [how, setHow] = useState<How>('space');
  const pieces = how === 'space' ? text.split(' ') : text.trim() === '' ? [] : text.trim().split(/\s+/);
  const bad = pieces.findIndex((p) => p === '' || Number.isNaN(Number(p)));
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<T> label="Text" options={TEXTS.map((t) => [t, `"${t.replaceAll(' ', '·')}"`])} value={text} set={setText} code />
        <Choice<How> label="How" options={[['space', 'split(" ")'], ['spaces', 'trim, split("\\\\s+")']]} value={how} set={setHow} code />
      </div>
      <svg viewBox="0 0 330 140" className={s.art} role="img" aria-label="The pieces split gives back, each in a box, with the double each one becomes under it. Splitting at every single space makes empty pieces where there are two spaces in a row, and an empty piece can't become a number. Trimming first and splitting at one or more spaces gives only the numbers.">
        <Text x={8} y={16} text={`${pieces.length} piece${pieces.length === 1 ? '' : 's'}`} color={DIM} />
        {pieces.map((p, k) => (
          <g key={k}>
            <rect x={6 + k * 64} y={26} width={58} height={28} rx="4" fill="#26282c" stroke={k === bad ? ORANGE : BLUE} strokeWidth="2" />
            <text x={35 + k * 64} y={45} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
              {`"${p}"`}
            </text>
            <text x={35 + k * 64} y={76} textAnchor="middle" fill={k === bad ? ORANGE : GREEN} fontSize="12" fontFamily={MONO}>
              {k === bad ? '✗' : bad >= 0 && k > bad ? '' : Number(p)}
            </text>
          </g>
        ))}
        <text x={8} y={124} fill={bad >= 0 ? ORANGE : GREEN} fontSize="12" fontWeight="700" fontFamily={MONO}>
          {bad >= 0 ? 'NumberFormatException: empty String' : `new double[] {${pieces.join(', ')}}`}
        </text>
      </svg>
      <Say>{bad >= 0 ? 'Two spaces in a row, or a space at the start, leave an empty piece between them. parseDouble can’t read that.' : pieces.length === 0 ? 'Empty text gives an empty array: no numbers, so mean says undefined.' : 'Trim the ends, then split at one or more spaces: only the numbers are left.'}</Say>
    </Frame>
  );
}
