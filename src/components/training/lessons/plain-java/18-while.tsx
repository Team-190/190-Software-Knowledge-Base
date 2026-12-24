import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const INPUT = ['7 / 2', '', 'help', 'quit', '2 + 3'];
const MONO = 'var(--ifm-font-family-monospace)';
type Step = { line: string | null; did: string };
const STEPS: Step[] = [];
for (const line of INPUT) {
  if (line === 'quit') {
    STEPS.push({ line, did: 'break' });
    break;
  }
  STEPS.push({ line, did: line === '' ? 'skip it' : 'handle(line)' });
}

/** while (true) goes round until a break: one line per time round. */
export function LoopTrace(): JSX.Element {
  const [at, setAt] = useState(0);
  const done = at >= STEPS.length;
  return (
    <Frame>
      <div className={s.controls}>
        <button type="button" className="button button--primary button--sm" onClick={() => setAt(at + 1)} disabled={done}>
          Go round
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => setAt(0)}>
          Start again
        </button>
      </div>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A loop drawn as a circle: read a line, then stop or handle it, then back to reading. Next to it, the lines someone typed, one per time round. When the line is quit, break leaves the loop, and the line after quit is never read.">
        <circle cx={70} cy={90} r={52} fill="none" stroke={done ? DIM : BLUE} strokeWidth="2.5" strokeDasharray={done ? '4 4' : undefined} />
        <Text x={70} y={86} text="while (true)" middle bold />
        <Text x={70} y={102} text={done ? 'left the loop' : `time ${at + 1}`} middle color={done ? ORANGE : DIM} />
        {INPUT.map((l, i) => {
          const y = 22 + i * 30;
          const step = STEPS[i];
          const past = i < at;
          const now = i === at && !done;
          return (
            <g key={i} opacity={!step ? 0.3 : past || now ? 1 : 0.5}>
              <rect x={140} y={y - 16} width={90} height={24} rx="4" fill="#26282c" stroke={now ? BLUE : DIM} strokeWidth={now ? 2 : 1} />
              <text x={148} y={y} fill={INK} fontSize="12" fontFamily={MONO}>
                {l === '' ? '(empty)' : l}
              </text>
              <text x={238} y={y} fill={step?.did === 'break' ? ORANGE : GREEN} fontSize="12" fontFamily={MONO}>
                {past ? step.did : !step ? 'never read' : ''}
              </text>
            </g>
          );
        })}
        {done && <Text x={8} y={190} text="After the loop: Bye!" color={GREEN} bold />}
      </svg>
      <Say>{done ? 'quit means break: the loop is left, and 2 + 3 is never read.' : at === 0 ? 'Each time round: read a line, then decide.' : 'Back to the top, for the next line.'}</Say>
    </Frame>
  );
}
