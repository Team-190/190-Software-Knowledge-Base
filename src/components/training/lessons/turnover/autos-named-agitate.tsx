import { useState, type JSX } from 'react';
import { GREEN } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { DOWN, Linkage } from '../rebuilt_2026/fourbar';
import { useClock } from '../rebuilt_2026/trip';
import { Timeline } from '../timeline';

const KINDS = { slow: { wait: 0.25, squeeze: 5, speed: 13 }, quick: { wait: 0.25, squeeze: 1.5, speed: 26 } };
/** Scoring never stops while the intake runs its own little list of steps beside it. */
export function TwoThingsAtOnce(): JSX.Element {
  const [kind, setKind] = useState<'slow' | 'quick'>('slow');
  const { wait, squeeze, speed } = KINDS[kind];
  const { t, set, bar, box } = useClock(7);
  const out = wait + squeeze;
  const pulled = DOWN - Math.max(0, Math.min(t, out) - wait) * speed;
  const at = t > out ? Math.min(DOWN, pulled + (t - out) * 160) : pulled;
  return (
    <Frame box={box}>
      <Choice<'slow' | 'quick'>
        label="Which command"
        options={[['slow', 'OP_1'], ['quick', 'OP_2']]}
        value={kind}
        set={(v) => {
          setKind(v);
          set(0);
        }}
      />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The intake from the side, squeezing in while the robot scores, then going back out.">
        <Linkage position={at} />
      </svg>
      <Timeline
        aria-label="Scoring runs the whole time. Beside it, the intake waits a moment, squeezes in slowly, and deploys again."
        seconds={7}
        now={t}
        rows={[
          { name: 'Shooter and clopper', bars: [{ from: 0, to: 7, text: 'scoring', color: GREEN }] },
          { name: 'Intake', bars: [{ from: 0, to: wait, idle: true }, { from: wait, to: out, text: kind === 'slow' ? 'squeezing, half speed' : 'squeezing' }, { from: out, to: 7, text: 'deployed' }] },
        ]}
      />
      {bar}
      <Say>{t < wait ? 'Press play. The intake gives the shooter a moment first.' : t < out ? 'The intake comes in and pushes the last fuel to the floor. Scoring never stopped.' : 'Back out, ready for the next fuel.'}</Say>
    </Frame>
  );
}
