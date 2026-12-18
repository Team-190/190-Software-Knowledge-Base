import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Mouth } from './coral';

/** A signal you don't refresh keeps its old value. Refresh both, every loop, together. */
export function ReadBothNow(): JSX.Element {
  const [deep, setDeep] = useState(0);
  const [refreshRight, setRefreshRight] = useState(false);
  const [old, setOld] = useState(0); // where the coral was the last time the right one was read
  const truth = (d: number, side: 'left' | 'right') => d > (side === 'left' ? 0.55 : 0.65);
  const left = truth(deep, 'left');
  const right = truth(refreshRight ? deep : old, 'right');
  const stale = !refreshRight && truth(deep, 'right') !== right;
  return (
    <Frame>
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="The intake from above with a coral sliding in, and a CANrange sensor on each side. A green sensor sees the coral. A sensor whose signal isn't refreshed shows what it saw at the start.">
        <Mouth deep={deep} slant={-4} left={left} right={right} />
        <Text x={60} y={70} text="left" end color={INK} />
        <Text x={250} y={70} text="right" color={stale ? ORANGE : INK} />
        <Text x={6} y={176} text={`inputs: left ${left}, right ${right}`} bold color={stale ? ORANGE : GREEN} />
      </svg>
      <Slide name="Coral" min={0} max={1} step={0.05} value={deep} set={setDeep} says={`${Math.round(deep * 100)}% in`} />
      <Check
        label="Refresh the right sensor too"
        on={refreshRight}
        set={(on) => {
          setRefreshRight(on);
          setOld(deep);
        }}
      />
      <Say>{stale ? 'The right sensor sees the coral, but its signal was never refreshed, so the inputs still say what it saw long ago.' : refreshRight ? 'Both read fresh, at the same moment.' : 'Slide the coral in. The right sensor only gets refreshed if you ask.'}</Say>
    </Frame>
  );
}
