import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Hist = 'some' | 'empty';
const MONO = 'var(--ifm-font-family-monospace)';

/** An Optional is a box that might be empty; ifPresentOrElse handles both. */
export function MaybeBox(): JSX.Element {
  const [hist, setHist] = useState<Hist>('some');
  const full = hist === 'some';
  return (
    <Frame>
      <Choice<Hist> label="History" options={[['some', '2 + 3, then 7 / 2'], ['empty', 'Empty']]} value={hist} set={setHist} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="last gives back a box: an Optional. With lines in the history, the box holds the newest line. With an empty history, the box is empty. ifPresentOrElse takes two paths: one that runs the line again if there is one, and one that says there's nothing to run.">
        <text x={8} y={22} fill={INK} fontSize="12" fontFamily={MONO}>
          history.last()
        </text>
        <rect x={110} y={34} width={110} height={56} rx="6" fill="#26282c" stroke={full ? GREEN : DIM} strokeWidth="2" strokeDasharray={full ? undefined : '5 4'} />
        <Text x={165} y={50} text="Optional<String>" middle color={DIM} />
        <text x={165} y={76} textAnchor="middle" fill={full ? INK : DIM} fontSize="13" fontFamily={MONO}>
          {full ? '"7 / 2"' : '(empty)'}
        </text>
        <path d="M165 92V110M165 110H70V124M165 110H260V124" fill="none" stroke={DIM} />
        <rect x={6} y={126} width={150} height={56} rx="6" fill="#26282c" stroke={full ? GREEN : DIM} strokeWidth="2" opacity={full ? 1 : 0.35} />
        <Text x={81} y={146} text="if there's a value" middle color={full ? GREEN : DIM} bold />
        <text x={81} y={168} textAnchor="middle" fill={INK} fontSize="11" fontFamily={MONO}>
          respond("7 / 2")
        </text>
        <rect x={174} y={126} width={150} height={56} rx="6" fill="#26282c" stroke={full ? DIM : ORANGE} strokeWidth="2" opacity={full ? 0.35 : 1} />
        <Text x={249} y={146} text="if it's empty" middle color={full ? DIM : ORANGE} bold />
        <text x={249} y={168} textAnchor="middle" fill={INK} fontSize="10" fontFamily={MONO}>
          "nothing to run again"
        </text>
      </svg>
      <Say>{full ? 'The box has the newest line, so again runs it.' : 'With null there’d be nothing to remind you to check. An Optional’s type makes you handle the empty box.'}</Say>
    </Frame>
  );
}
