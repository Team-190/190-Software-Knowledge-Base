import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const INPUTS = ['2*(x+10.5)', '-3.5 + 4', '2 - 3', '2 # 3'] as const;
type Input = (typeof INPUTS)[number];
type Tok = { kind: string; text: string; from: number; to: number };
const MONO = 'var(--ifm-font-family-monospace)';
const COLOR: Record<string, string> = { NUMBER: BLUE, NAME: GREEN, OPERATOR: INK, LEFT: DIM, RIGHT: DIM };

function tokenize(t: string): { toks: Tok[]; error?: number } {
  const toks: Tok[] = [];
  let i = 0;
  while (i < t.length) {
    const c = t[i];
    const prev = toks.at(-1);
    const unary = c === '-' && (!prev || prev.kind === 'OPERATOR' || prev.kind === 'LEFT') && /[\d.]/.test(t[i + 1] ?? '');
    if (c === ' ') i++;
    else if (/[\d.]/.test(c) || unary) {
      const from = i++;
      while (i < t.length && /[\d.]/.test(t[i])) i++;
      toks.push({ kind: 'NUMBER', text: t.slice(from, i), from, to: i });
    } else if (/[a-z]/i.test(c)) {
      const from = i++;
      while (i < t.length && /[a-z\d]/i.test(t[i])) i++;
      toks.push({ kind: 'NAME', text: t.slice(from, i), from, to: i });
    } else if ('+-*/%^()'.includes(c)) {
      toks.push({ kind: c === '(' ? 'LEFT' : c === ')' ? 'RIGHT' : 'OPERATOR', text: c, from: i, to: i + 1 });
      i++;
    } else return { toks, error: i };
  }
  return { toks };
}

/** Left to right: a digit starts a number that runs until the digits stop. */
export function TokenWalk(): JSX.Element {
  const [input, setInput] = useState<Input>('-3.5 + 4');
  const [n, setN] = useState(1);
  const { toks, error } = tokenize(input);
  const steps = toks.length + (error === undefined ? 0 : 1);
  const shown = toks.slice(0, Math.min(n, toks.length));
  const atError = error !== undefined && n > toks.length;
  const cur = shown.at(-1);
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Input> label="Calculation" options={INPUTS.map((i) => [i, i])} value={input} set={(i) => (setInput(i), setN(1))} code />
        <button type="button" className="button button--primary button--sm" onClick={() => setN(n + 1)} disabled={n >= steps}>
          Next token
        </button>
      </div>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The calculation, one character per box. The characters of the token just read are underlined, and the list of tokens so far grows below, each with its kind. A minus at the start or after an operator is read as part of a number. A character the tokenizer doesn't know stops it with an error.">
        {[...input].map((c, k) => {
          const inCur = cur && k >= cur.from && k < cur.to && !atError;
          return (
            <g key={k}>
              <rect x={6 + k * 28} y={10} width={26} height={30} rx="3" fill={inCur ? '#1d3552' : '#26282c'} stroke={atError && k === error ? ORANGE : inCur ? BLUE : DIM} strokeWidth={inCur || (atError && k === error) ? 2 : 1} />
              <text x={19 + k * 28} y={30} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
                {c === ' ' ? '·' : c}
              </text>
              <Text x={19 + k * 28} y={54} text={String(k)} middle color={DIM} />
            </g>
          );
        })}
        {shown.map((t, k) => (
          <g key={k}>
            <rect x={6 + (k % 4) * 80} y={70 + Math.floor(k / 4) * 46} width={74} height={38} rx="5" fill="#26282c" stroke={COLOR[t.kind]} />
            <text x={43 + (k % 4) * 80} y={86 + Math.floor(k / 4) * 46} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
              {t.text}
            </text>
            <Text x={43 + (k % 4) * 80} y={102 + Math.floor(k / 4) * 46} text={t.kind} middle color={DIM} />
          </g>
        ))}
        {atError && <Text x={8} y={162} text={`CalcException: I don't know "${input[error!]}"`} color={ORANGE} bold />}
      </svg>
      <Say>{atError ? 'Not a digit, letter, operator or parenthesis: say so, instead of guessing.' : cur?.kind === 'NUMBER' && cur.text.startsWith('-') ? 'Nothing before this -, so it’s part of the number, not a minus.' : cur?.kind === 'NUMBER' || cur?.kind === 'NAME' ? 'The inner loop kept going until the characters stopped matching.' : 'One character is the whole token.'}</Say>
    </Frame>
  );
}
