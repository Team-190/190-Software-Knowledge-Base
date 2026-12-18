import { useState, type JSX } from 'react';
import { GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Mouth } from './coral';

/** One sensor means the coral is on its way in. Both mean it's all the way in, square. */
export function LooseOrLocked(): JSX.Element {
  const [deep, setDeep] = useState(0.4);
  const [slant, setSlant] = useState(-12);
  // The coral's ends, from its middle and how much it's tipped; each sensor sees the end on its side.
  const end = (side: number) => deep - (side * slant) / 90;
  const left = end(-1) > 0.6;
  const right = end(1) > 0.6;
  const light = (x: number, on: boolean, name: string, why: string) => (
    <g>
      <circle cx={x} cy={112} r="10" fill={on ? GREEN : '#34373d'} stroke="#fff" strokeWidth="2" />
      <Text x={x} y={140} text={name} middle bold color="#fff" />
      <Text x={x} y={156} text={why} middle color={INK} />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 280" className={s.art} role="img" aria-label="The intake from above with a coral, possibly tipped, and a sensor on each side. Below, two lights: loose is either sensor, locked is both.">
        <g>
          <Mouth deep={deep} slant={slant} left={left} right={right} />
        </g>
        <g transform="translate(0 110)">
          {light(100, left || right, 'Loose', 'either sees it')}
          {light(230, left && right, 'Locked', 'both see it')}
        </g>
      </svg>
      <Slide name="In" min={0} max={1} step={0.05} value={deep} set={setDeep} says={`${Math.round(deep * 100)}%`} />
      <Slide name="Tipped" min={-20} max={20} value={slant} set={setSlant} says={`${slant}°`} />
      <Say>{left && right ? 'Both sides see it: locked in, square. The rollers can stop.' : left || right ? 'One side sees it: it’s in, but crooked or not all the way. Don’t take another one.' : 'Nothing yet.'}</Say>
    </Frame>
  );
}
