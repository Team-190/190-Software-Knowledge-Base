import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type X = 'nan' | 'two' | 'pi';
type Order = 'right' | 'wrong';
const XS: Record<X, [string, number]> = { nan: ['NaN', NaN], two: ['2.0', 2], pi: ['3.14159', 3.14159] };
const MONO = 'var(--ifm-font-family-monospace)';

/** Three cases, asked in order: the first one that's true decides. */
export function FormatPath(): JSX.Element {
  const [x, setX] = useState<X>('nan');
  const [order, setOrder] = useState<Order>('right');
  const v = XS[x][1];
  const valid = Number.isFinite(v);
  const whole = Math.trunc(v) === v;
  const questions =
    order === 'right'
      ? [
          { ask: 'not a real answer?', yes: !valid, gives: '"undefined"' },
          { ask: 'whole?', yes: whole, gives: `"${Math.trunc(v)}"` },
        ]
      : [
          { ask: 'whole?', yes: whole, gives: `"${Math.trunc(v)}"` },
          { ask: 'not a real answer?', yes: !valid, gives: '"undefined"' },
        ];
  const hit = questions.findIndex((q) => q.yes);
  const rounded = Number.isNaN(v) ? '"0.0"' : `"${Math.round(v * 1e4) / 1e4}"`;
  const result = hit < 0 ? rounded : questions[hit].gives;
  const wrong = x === 'nan' && order === 'wrong';
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<X> label="x" options={(Object.keys(XS) as X[]).map((k) => [k, XS[k][0]])} value={x} set={setX} code />
        <Choice<Order> label="Order" options={[['right', 'Real first'], ['wrong', 'Whole first']]} value={order} set={setOrder} />
      </div>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A path going down through two questions, then else. The path stops at the first question that's true and gives back its text. If none is true, the number is rounded. Changing the order of the questions changes what NaN gives back.">
        {questions.map((q, i) => {
          const y = 14 + i * 56;
          const reached = hit < 0 || i <= hit;
          return (
            <g key={q.ask} opacity={reached ? 1 : 0.35}>
              <rect x={6} y={y} width={170} height={36} rx="6" fill="#26282c" stroke={i === hit ? GREEN : BLUE} strokeWidth="2" />
              <text x={16} y={y + 23} fill={INK} fontSize="12" fontFamily={MONO}>
                {`${i ? 'else if' : 'if'} ${q.ask}`}
              </text>
              <Text x={186} y={y + 23} text={i === hit ? `yes → ${q.gives}` : reached ? 'no' : ''} color={i === hit ? GREEN : DIM} bold={i === hit} />
            </g>
          );
        })}
        <g opacity={hit < 0 ? 1 : 0.35}>
          <rect x={6} y={126} width={170} height={36} rx="6" fill="#26282c" stroke={hit < 0 ? GREEN : BLUE} strokeWidth="2" />
          <text x={16} y={149} fill={INK} fontSize="12" fontFamily={MONO}>
            else round it
          </text>
          {hit < 0 && <Text x={186} y={149} text={`→ ${rounded}`} color={wrong ? ORANGE : GREEN} bold />}
        </g>
        <text x={8} y={190} fill={wrong ? ORANGE : INK} fontSize="13" fontFamily={MONO}>
          {`number(${XS[x][0]}, 4) gives ${result}`}
        </text>
      </svg>
      <Say>{wrong ? 'NaN isn’t whole, so it falls all the way through and gets rounded: 0.0. Wrong, and it looks like a real answer.' : 'The first question that says yes decides. Nothing after it is even asked.'}</Say>
    </Frame>
  );
}
