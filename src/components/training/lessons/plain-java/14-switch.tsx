import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const OPS = ['+', '-', '*', '/', '%', '^', '?'] as const;
type Op = (typeof OPS)[number];
const METHOD: Record<string, string> = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide', '%': 'remainder', '^': 'power' };
const MONO = 'var(--ifm-font-family-monospace)';

/** One value picks one of many roads; default catches the rest. */
export function SwitchRoads(): JSX.Element {
  const [op, setOp] = useState<Op>('*');
  const cases = [...Object.keys(METHOD), 'default'];
  const hit = METHOD[op] ? op : 'default';
  return (
    <Frame>
      <Choice<Op> label="op" options={OPS.map((o) => [o, `'${o}'`])} value={op} set={setOp} code />
      <svg viewBox="0 0 330 230" className={s.art} role="img" aria-label="A switch on op at the top, with a road to each case below it: one for each operator, and default. The road for the chosen operator is lit, and it leads to the Arithmetic method that case calls. An operator with no case goes to default, which gives NaN.">
        <rect x={115} y={6} width={100} height={28} rx="6" fill="#26282c" stroke={BLUE} strokeWidth="2" />
        <text x={165} y={25} textAnchor="middle" fill={INK} fontSize="12" fontFamily={MONO}>
          {`switch ('${op}')`}
        </text>
        {cases.map((c, i) => {
          const y = 56 + i * 24;
          const on = c === hit;
          return (
            <g key={c}>
              <path d={`M165 34V${y - 6}H60`} fill="none" stroke={on ? GREEN : DIM} strokeWidth={on ? 2.5 : 1} opacity={on ? 1 : 0.4} />
              <text x={14} y={y} fill={on ? GREEN : DIM} fontSize="12" fontWeight={on ? 700 : 400} fontFamily={MONO}>
                {c === 'default' ? 'default ->' : `case '${c}' ->`}
              </text>
              <text x={120} y={y} fill={on ? INK : DIM} fontSize="12" fontFamily={MONO}>
                {c === 'default' ? 'Double.NaN' : `Arithmetic.${METHOD[c]}(a, b)`}
              </text>
            </g>
          );
        })}
      </svg>
      <Say>{hit === 'default' ? 'No case matches, so default runs. A switch without one would leave this case with no answer.' : `The case for '${op}' runs, and only that one. Then the switch is done.`}</Say>
    </Frame>
  );
}
