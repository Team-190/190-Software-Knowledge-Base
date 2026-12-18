import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type State = 'IDLE' | 'AUTO_AIM' | 'UNWRAPPING';

/** The turret writes down what it was doing before it unwraps. Run the check again, and the note gets overwritten. */
export function TheNote(): JSX.Element {
  const [careful, setCareful] = useState(false);
  const [loops, setLoops] = useState(0);
  // Loop 1 notices the limit, loop 2 is still at the limit, and loop 3 is done unwrapping.
  const steps: { state: State; note: State; say: string }[] = [
    { state: 'AUTO_AIM', note: 'IDLE', say: 'The turret is following the hub, and it just reached the end of its cables. Run a loop.' },
    { state: 'UNWRAPPING', note: 'AUTO_AIM', say: 'Out of range! It wrote down what it was doing, and started unwrapping.' },
    careful
      ? { state: 'UNWRAPPING', note: 'AUTO_AIM', say: 'Still out of range, because turning back takes time. But it’s already unwrapping, so it leaves the note alone.' }
      : { state: 'UNWRAPPING', note: 'UNWRAPPING', say: 'Still out of range, because turning back takes time. So it wrote the note again, over the old one!' },
    careful ? { state: 'AUTO_AIM', note: 'UNWRAPPING', say: 'Back in range. The note said AUTO_AIM, so it’s following the hub again.' } : { state: 'IDLE', note: 'UNWRAPPING', say: 'Back in range. But the note only says UNWRAPPING, so it has no idea what to do, and stops aiming.' },
  ];
  const now = steps[loops];
  const good = loops < 2 || careful;
  return (
    <Frame>
      <svg viewBox="0 0 330 112" className={s.art} role="img" aria-label="Two boxes: what the turret is doing now, and a note with what it was doing before. When the turret reaches its limit, the first box is copied to the note. If that happens twice, the note is lost.">
        <rect x="6" y="28" width="142" height="46" rx="8" fill="#1c3f6b" stroke={BLUE} strokeWidth="2.5" />
        <Text x={77} y={18} text="doing now" middle />
        <text x="77" y="56" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" fontFamily="var(--ifm-font-family-monospace)">
          {now.state}
        </text>
        <g transform="rotate(-2 250 52)">
          <rect x="184" y="28" width="138" height="46" fill="#3b3420" stroke={good ? '#d9a514' : ORANGE} strokeWidth="2.5" />
          <text x="253" y="56" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" fontFamily="var(--ifm-font-family-monospace)">
            {now.note}
          </text>
        </g>
        <Text x={253} y={18} text="note: go back to" middle />
        <Text x={165} y={102} text={['loop 0', 'loop 1', 'loop 2', 'a while later'][loops]} middle color={loops === 3 ? (careful ? GREEN : ORANGE) : DIM} bold />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setLoops((loops + 1) % 4)}>
          {loops === 3 ? 'Start over' : loops === 2 ? 'Finish unwrapping' : 'Run one loop'}
        </button>
        <Check label="Skip it if already unwrapping" on={careful} set={(v) => {
          setCareful(v);
          setLoops(0);
        }} />
      </div>
      <Say>{now.say}</Say>
    </Frame>
  );
}
