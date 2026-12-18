import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Level = 'L2' | 'L3' | 'L4';
const SPIT: Record<'top' | 'low', { volts: number; seconds: number }> = { top: { volts: 4, seconds: 0.4 }, low: { volts: 10, seconds: 0.15 } };

/** No sensor says the coral is out, so the spit is timed. L4 spits gently for longer; the rest hard and short. */
export function TimedSpit(): JSX.Element {
  const [level, setLevel] = useState<Level>('L4');
  const spit = SPIT[level === 'L4' ? 'top' : 'low'];
  const push = spit.volts * spit.seconds; // volt-seconds: about how far the roller turns
  const W = 260;
  return (
    <Frame>
      <Choice<Level> label="Selected height" options={[['L2', 'L2'], ['L3', 'L3'], ['L4', 'L4']]} value={level} set={setLevel} />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="Two bars for the spit at this height: how hard the roller pushes, and for how long. Multiplied, they give about how far the roller turns, which is nearly the same for every level.">
        <Text x={6} y={20} text="how hard" color={INK} />
        <rect x="66" y="8" width={(spit.volts / 12) * W} height="16" rx="3" fill={level === 'L4' ? GREEN : BLUE} />
        <Text x={72 + (spit.volts / 12) * W} y={21} text={`${spit.volts} V`} bold color="#fff" />
        <Text x={6} y={52} text="how long" color={INK} />
        <rect x="66" y="40" width={(spit.seconds / 0.5) * W} height="16" rx="3" fill={level === 'L4' ? GREEN : BLUE} />
        <Text x={72 + (spit.seconds / 0.5) * W} y={53} text={`${spit.seconds} s`} bold color="#fff" />
        <Text x={6} y={92} text={`how far the roller turns: about ${push.toFixed(1)} V·s`} bold color={ORANGE} />
        <Text x={6} y={112} text="L4: 4 V × 0.4 s = 1.6    others: 10 V × 0.15 s = 1.5" color={INK} />
        <Text x={6} y={140} text={level === 'L4' ? 'gentle and long' : 'hard and short'} bold color={level === 'L4' ? GREEN : BLUE} />
      </svg>
      <Say>{level === 'L4' ? 'At the top branch, the coral is pushed out gently, most likely so it lands on the branch instead of shooting past.' : 'Lower down, a short hard push is enough. Either way the roller turns about as far, enough to clear the coral.'}</Say>
    </Frame>
  );
}
