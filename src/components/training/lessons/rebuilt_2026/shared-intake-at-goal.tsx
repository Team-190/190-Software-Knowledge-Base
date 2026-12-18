import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from './fourbar';

const END = 1.2;

/** Right after a deploy, the rollers are ready long before the linkage is. "Either" says yes too early. */
export function EarlyYes(): JSX.Element {
  const [t, setT] = useState(0.3);
  const [both, setBoth] = useState<'either' | 'both'>('either');
  const part = Math.min(1, Math.max(0, (t - 0.1) / 0.8));
  const is = IN + (DOWN - IN) * part * part * (3 - 2 * part);
  const linkage = t < 0.1 || DOWN - is < 2; // before the deploy it's at its old goal
  const roller = t < 0.1 || t >= 0.14;
  const yes = both === 'both' ? linkage && roller : linkage || roller;
  const there = DOWN - is < 2 && t >= 0.14;
  const lamp = (y: number, name: string, on: boolean) => (
    <g>
      <circle cx="226" cy={y} r="8" fill={on ? GREEN : '#26282c'} stroke={on ? '#9be3c0' : DIM} strokeWidth="2" />
      <Text x={241} y={y + 4} text={name} color={on ? '#fff' : INK} />
    </g>
  );
  return (
    <Frame>
      <Choice<'either' | 'both'> label="When is it at its goal?" options={[['either', 'Either is enough'], ['both', 'Both have to be']]} value={both} set={setBoth} />
      <svg viewBox="0 20 330 168" className={s.art} role="img" aria-label="The intake swinging out, with lamps for the linkage at its goal and the rollers at theirs. The rollers' lamp lights almost right away. The linkage's lamp lights when it arrives.">
        <Linkage position={is} rollers={t >= 0.1 ? 'in' : 'off'} />
        {lamp(34, 'linkage', linkage)}
        {lamp(56, 'rollers', roller)}
        <Text x={218} y={84} text={yes ? '“At goal!”' : '“Not yet.”'} bold color={yes ? (t < 0.1 || there ? '#9be3c0' : ORANGE) : INK} />
      </svg>
      <Slide name="Time" min={0} max={END} step={0.02} value={t} set={setT} says={`${t.toFixed(2)} s`} />
      <Say>{t < 0.1 ? 'Stowed, and at its goal. The deploy command comes at 0.1 s.' : yes && !there ? 'Too early! The rollers are up to their voltage, but the intake is still swinging.' : yes ? 'The intake is out and pulling. Now it’s really ready.' : 'One part isn’t there yet, so the answer is no.'}</Say>
    </Frame>
  );
}
