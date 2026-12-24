import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type View = 'record' | 'class';
type Text = 'num' | 'blank';
const MONO = 'var(--ifm-font-family-monospace)';
const CLASS = [
  'final class Token {',
  '  private final TokenKind kind;',
  '  private final String text;',
  '  Token(TokenKind kind, String text) {',
  '    this.kind = kind; this.text = text;',
  '  }',
  '  TokenKind kind() { return kind; }',
  '  String text() { return text; }',
  '  equals(...), hashCode(), toString()',
  '}',
];

/** One line of record is the whole class on the right; a compact constructor can still say no. */
export function TokenRecord(): JSX.Element {
  const [view, setView] = useState<View>('record');
  const [text, setText] = useState<Text>('num');
  const lines = view === 'record' ? ['record Token(TokenKind kind, String text) {', '  Token {', '    if (text is blank) throw ...;', '  }', '}'] : CLASS;
  const blank = text === 'blank';
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<View> label="Show" options={[['record', 'What you write'], ['class', 'What Java writes']]} value={view} set={setView} />
        <Choice<Text> label="new Token(NUMBER, ...)" options={[['num', '"2.5"'], ['blank', '" "']]} value={text} set={setText} code />
      </div>
      <svg viewBox="0 0 330 210" className={s.art} role="img" aria-label="On one side, the record as you write it: one header line and a compact constructor. On the other, the class Java writes from it: two final fields, a constructor, two getters, and equals, hashCode and toString. Below, making a token with blank text is refused by the compact constructor.">
        <rect x={4} y={4} width={322} height={lines.length * 16 + 12} rx="5" fill="#1e1e1e" stroke={view === 'record' ? BLUE : DIM} />
        {lines.map((l, i) => (
          <text key={i} x={12} y={21 + i * 16} fill={l.includes('equals') ? DIM : INK} fontSize="10.5" fontFamily={MONO} xmlSpace="preserve">
            {l}
          </text>
        ))}
        <text x={8} y={196} fill={blank ? ORANGE : GREEN} fontSize="11.5" fontWeight="700" fontFamily={MONO}>
          {blank ? 'IllegalArgumentException: a token needs text' : 'Token[kind=NUMBER, text=2.5]'}
        </text>
      </svg>
      <Say>{view === 'class' ? 'All of that, written for you, and kept in step whenever the header changes.' : blank ? 'The compact constructor runs before the fields are set, so a bad token never exists.' : 'Printing a record shows its parts: toString was written for you too.'}</Say>
    </Frame>
  );
}
