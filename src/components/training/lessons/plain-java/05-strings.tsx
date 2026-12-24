import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Arrow, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const WORDS = ['help', 'Demo', 'memory 2'] as const;
type Word = (typeof WORDS)[number];
const MONO = 'var(--ifm-font-family-monospace)';

/** A String method gives back a new String; + joins pieces into another. */
export function StringPieces(): JSX.Element {
  const [word, setWord] = useState<Word>('help');
  const piece = (x: number, y: number, w: number, text: string, color: string) => (
    <g>
      <rect x={x} y={y} width={w} height={28} rx="5" fill="#26282c" stroke={color} strokeWidth="2" />
      <text x={x + w / 2} y={y + 19} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
        {text}
      </text>
    </g>
  );
  const upper = word.toUpperCase();
  return (
    <Frame>
      <Choice<Word> label="The text" options={WORDS.map((w) => [w, `"${w}"`])} value={word} set={setWord} code />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="The text you choose, in a box. An arrow labeled toUpperCase leads to a new box with the same text in capitals, while the first box stays as it was. Then three boxes, the equals signs, the capitals and the equals signs again, are joined with plus signs into the heading.">
        {piece(100, 10, 130, `"${word}"`, BLUE)}
        <Text x={244} y={29} text="text (unchanged)" color={DIM} />
        <Arrow from={[165, 40]} to={[165, 74]} color={DIM} width={2} />
        <Text x={174} y={62} text=".toUpperCase()" color={BLUE} />
        {piece(100, 78, 130, `"${upper}"`, BLUE)}
        {piece(6, 128, 70, '"=== "', DIM)}
        <Text x={84} y={147} text="+" middle bold />
        {piece(92, 128, 146, `"${upper}"`, BLUE)}
        <Text x={246} y={147} text="+" middle bold />
        {piece(254, 128, 70, '" ==="', DIM)}
        <text x={165} y={190} textAnchor="middle" fill={GREEN} fontSize="14" fontWeight="700" fontFamily={MONO}>
          {`"=== ${upper} ==="`}
        </text>
      </svg>
      <Say>toUpperCase gives back a new String in capitals; the text you started with doesn’t change. Then + joins three Strings into one.</Say>
    </Frame>
  );
}
