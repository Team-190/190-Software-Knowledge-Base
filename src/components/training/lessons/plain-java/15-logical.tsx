import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const OPS = ['+', '-', '*', '/', '%', '^'];
const TRY = ['+', '/', '^', 'x', '('] as const;
type C = (typeof TRY)[number];
const MONO = 'var(--ifm-font-family-monospace)';

/** A chain of || is true at the first true part, and Java stops looking there. */
export function OrGate(): JSX.Element {
  const [c, setC] = useState<C>('/');
  const hit = OPS.indexOf(c);
  return (
    <Frame>
      <Choice<C> label="c" options={TRY.map((t) => [t, `'${t}'`])} value={c} set={setC} code />
      <svg viewBox="0 0 330 140" className={s.art} role="img" aria-label="Six comparisons in a row, joined by or: c equals plus, c equals minus, and so on. Java checks them left to right. The first one that's true is green, and the ones after it are greyed out because Java never checks them. If none is true, every one is checked and the answer is false.">
        {OPS.map((o, i) => {
          const x = 6 + (i % 3) * 108;
          const y = 12 + Math.floor(i / 3) * 52;
          const checked = hit < 0 || i <= hit;
          const yes = i === hit;
          return (
            <g key={o} opacity={checked ? 1 : 0.3}>
              <rect x={x} y={y} width={96} height={30} rx="5" fill="#26282c" stroke={yes ? GREEN : checked ? ORANGE : DIM} strokeWidth="2" />
              <text x={x + 48} y={y + 20} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
                {`c == '${o}'`}
              </text>
              <Text x={x + 48} y={y + 44} text={checked ? String(yes) : 'not checked'} middle color={yes ? GREEN : DIM} />
              {i % 3 < 2 && <Text x={x + 102} y={y + 20} text="||" middle color={DIM} />}
            </g>
          );
        })}
        <text x={8} y={132} fill={hit >= 0 ? GREEN : ORANGE} fontSize="13" fontWeight="700" fontFamily={MONO}>
          {`isOperator('${c}') is ${hit >= 0}`}
        </text>
      </svg>
      <Say>{hit >= 0 ? `True at part ${hit + 1}, so Java skips the rest: one true part is all || needs.` : 'Every part is false, so the whole thing is false.'}</Say>
    </Frame>
  );
}
