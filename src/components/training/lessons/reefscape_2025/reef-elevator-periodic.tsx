import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { useClock } from '../rebuilt_2026/trip';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Lift } from './elevator';

type Plan = 'one' | 'two';
const K = 120;

/** The same strong gains that move fast between heights slam into the hard stop at the bottom. A soft set just for stow lands gently. */
export function SoftLanding(): JSX.Element {
  const [plan, setPlan] = useState<Plan>('one');
  const { t, set, bar, box } = useClock(2);
  // Down from L3 to stow. Made up: strong gains arrive fast and bounce; soft ones ease in.
  const at = plan === 'one' ? (t < 0.45 ? 0.8 * (1 - (t / 0.45) ** 2) : Math.abs(0.07 * Math.sin((t - 0.45) * 14) * Math.exp(-(t - 0.45) * 4))) : 0.8 * Math.exp(-((t * 2.6) ** 1.6));
  const hit = plan === 'one' && t > 0.42 && t < 0.75;
  return (
    <Frame box={box}>
      <Choice<Plan>
        label="Gains for stow"
        options={[['one', 'Slot 0 everywhere'], ['two', 'Slot 1 for stow']]}
        value={plan}
        set={(v) => {
          setPlan(v);
          set(0);
        }}
      />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The elevator coming down from L3 to stow, onto its hard stop. With the moving gains it slams into the bottom and bounces. With the soft stow gains it settles gently.">
        <Lift x={165} floor={140} top={130} at={at * K} color={hit ? ORANGE : GREEN} />
        <Text x={240} y={136} text="hard stop" color={INK} />
        {hit && <Text x={165} y={20} text="BANG" middle bold color={ORANGE} />}
      </svg>
      {bar}
      <Say>{plan === 'one' ? 'Gains strong enough to move quickly hit the bottom hard, then bounce. That bends things over a season.' : 'Softer gains near the bottom: a little slower, and the carriage sets down.'}</Say>
    </Frame>
  );
}

export { ElevatorTuner } from './elevator-tuner';
