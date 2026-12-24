import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const PAIRS = { '12 18': [12, 18], '1071 462': [1071, 462], '17 5': [17, 5] } as const;
type Pair = keyof typeof PAIRS;
const MONO = 'var(--ifm-font-family-monospace)';

function steps(a: number, b: number): [number, number][] {
  const out: [number, number][] = [[a, b]];
  while (b !== 0) {
    [a, b] = [b, a % b];
    out.push([a, b]);
  }
  return out;
}

/** Euclid: (a, b) becomes (b, a % b) until b is 0. */
export function EuclidSteps(): JSX.Element {
  const [pair, setPair] = useState<Pair>('1071 462');
  const [shown, setShown] = useState(1);
  const all = steps(...(PAIRS[pair] as unknown as [number, number]));
  const rows = all.slice(0, shown);
  const done = shown >= all.length;
  const max = Math.max(...PAIRS[pair]);
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Pair> label="The pair" options={(Object.keys(PAIRS) as Pair[]).map((p) => [p, `gcd ${p}`])} value={pair} set={(p) => (setPair(p), setShown(1))} code />
        <button type="button" className="button button--primary button--sm" onClick={() => setShown(shown + 1)} disabled={done}>
          Next step
        </button>
      </div>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="Each row is one time round the loop: the pair a and b, drawn as two bars, and a % b. The next row's pair is b and a % b. The bars get shorter every row. When b reaches 0, a is the greatest common divisor.">
        <Text x={8} y={14} text="a" color={BLUE} bold />
        <Text x={150} y={14} text="b" color={ORANGE} bold />
        <Text x={318} y={14} text="a % b" end color={DIM} />
        {rows.map(([a, b], i) => {
          const y = 34 + i * 28;
          const last = b === 0;
          return (
            <g key={i}>
              <rect x={30} y={y - 12} width={Math.max(2, (a / max) * 110)} height={8} fill={last ? GREEN : BLUE} />
              <rect x={30} y={y - 2} width={Math.max(b ? 2 : 0, (b / max) * 110)} height={8} fill={ORANGE} />
              <text x={150} y={y} fill={INK} fontSize="12" fontFamily={MONO}>
                {`(${a}, ${b})`}
              </text>
              <text x={318} y={y} textAnchor="end" fill={last ? GREEN : DIM} fontSize="12" fontWeight={last ? 700 : 400} fontFamily={MONO}>
                {last ? `b is 0: gcd = ${a}` : `${a} % ${b} = ${a % b}`}
              </text>
            </g>
          );
        })}
      </svg>
      <Say>{done ? `Done in ${all.length - 1} step${all.length === 2 ? '' : 's'}. Counting down from ${Math.min(...PAIRS[pair])} to find it would take far more.` : 'The new pair is (b, a % b). Notice a needs saving before it’s replaced.'}</Say>
    </Frame>
  );
}
