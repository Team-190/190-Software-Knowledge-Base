import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Order = 'ours' | 'wpilib';
// Made-up gains, all different so a mix-up shows.
const G = { kS: 0.1, kV: 2.4, kA: 0.05, kG: 0.6 };
const PARAMS = ['ks', 'kg', 'kv', 'ka'];

/** WPILib's ArmFeedforward wants kS, kG, kV, kA. Passed in another order, each gain lands in the wrong place. */
export function WhichSlot(): JSX.Element {
  const [order, setOrder] = useState<Order>('ours');
  const given = order === 'ours' ? [G.kS, G.kV, G.kA, G.kG] : [G.kS, G.kG, G.kV, G.kA];
  const names = order === 'ours' ? ['kS', 'kV', 'kA', 'kG'] : ['kS', 'kG', 'kV', 'kA'];
  const hold = given[1]; // what it uses to hold the arm level, standing still
  const right = order === 'wpilib';
  return (
    <Frame>
      <Choice<Order> label="Passed in as" code options={[['ours', 'kS, kV, kA, kG'], ['wpilib', 'kS, kG, kV, kA']]} value={order} set={setOrder} />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="Four slots of WPILib's ArmFeedforward, in order: ks, kg, kv, ka, and which of our gains lands in each. Below: the volts it uses to hold a level arm still.">
        <Text x={6} y={18} text="new ArmFeedforward(" color={INK} />
        {PARAMS.map((p, i) => (
          <g key={p}>
            <rect x={10 + i * 79} y="28" width="72" height="54" rx="6" fill="#26282c" stroke={names[i].toLowerCase() === p ? GREEN : ORANGE} strokeWidth="2" />
            <Text x={46 + i * 79} y={46} text={p} middle color={INK} />
            <Text x={46 + i * 79} y={70} text={`${names[i]} = ${given[i]}`} middle bold color="#fff" />
          </g>
        ))}
        <Text x={6} y={110} text={`holding the arm level: ${hold} V`} bold color={right ? GREEN : ORANGE} />
        <Text x={6} y={130} text={`it needs: ${G.kG} V`} color={INK} />
      </svg>
      <Say>{right ? 'Every gain in its own slot. Level and still, it gives exactly kG.' : `kV landed in the gravity slot, so it holds the arm with ${G.kV} V instead of ${G.kG}. In sim the arm would fling upward.`}</Say>
    </Frame>
  );
}
