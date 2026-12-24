import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const LINES = ['2 + 3', '10 / 4', '2 +', 'two + 3', '2 x 3'] as const;
type Line = (typeof LINES)[number];
const MONO = 'var(--ifm-font-family-monospace)';
const isNum = (w?: string) => w !== undefined && w !== '' && !Number.isNaN(Number(w));

/** A Scanner on a String hands out its pieces; check each one before you take it. */
export function LineToParts(): JSX.Element {
  const [line, setLine] = useState<Line>('2 + 3');
  const words = line.split(' ');
  const checks: [string, boolean][] = [
    ['hasNextDouble()', isNum(words[0])],
    ['hasNext()', words[1] !== undefined],
    ['isOperator', words[1] !== undefined && words[1].length === 1 && '+-*/%^'.includes(words[1])],
    ['hasNextDouble()', isNum(words[2])],
  ];
  const fail = checks.findIndex(([, ok]) => !ok);
  const answer = fail < 0 ? { '+': Number(words[0]) + Number(words[2]), '/': Number(words[0]) / Number(words[2]) }[words[1]] : undefined;
  return (
    <Frame>
      <Choice<Line> label="The line" options={LINES.map((l) => [l, l])} value={line} set={setLine} code />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The line split into its pieces. Under it, the four checks the code makes, in order: is the first piece a number, is there a second, is it an operator, is the third a number. The first check that fails stops it, and the answer is NaN. If all pass, the answer is worked out.">
        {words.map((w, i) => (
          <g key={i}>
            <rect x={6 + i * 80} y={8} width={70} height={28} rx="4" fill="#26282c" stroke={fail >= 0 && [0, 1, 1, 2][fail] === i ? ORANGE : DIM} />
            <text x={41 + i * 80} y={27} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
              {w}
            </text>
          </g>
        ))}
        {checks.map(([c, ok], i) => {
          const reached = fail < 0 || i <= fail;
          return (
            <g key={i} opacity={reached ? 1 : 0.3}>
              <text x={14} y={64 + i * 24} fill={INK} fontSize="12" fontFamily={MONO}>
                {c}
              </text>
              <Text x={316} y={64 + i * 24} text={reached ? (ok ? 'yes' : 'no: give back NaN') : 'not asked'} end color={ok ? GREEN : reached ? ORANGE : DIM} bold={reached} />
            </g>
          );
        })}
        <text x={8} y={176} fill={fail < 0 ? GREEN : ORANGE} fontSize="14" fontWeight="700" fontFamily={MONO}>
          {fail < 0 ? `${line} = ${answer}` : `${line} → NaN (shows "undefined")`}
        </text>
      </svg>
      <Say>{fail < 0 ? 'Every check passed, so it reads all three pieces and works them out.' : 'Reading a number that isn’t there would crash the program. Asking first lets it say “no answer” instead.'}</Say>
    </Frame>
  );
}
