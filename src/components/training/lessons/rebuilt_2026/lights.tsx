import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const SLOTS = ['stowed', 'collecting', 'spitting', 'slow'] as const;
type Slot = (typeof SLOTS)[number];
const COLORS: Record<Slot, string> = { stowed: GREEN, collecting: BLUE, spitting: ORANGE, slow: FUEL };

/** Four plugs that are all the same shape: `boolean` in, nothing out. Java can't tell if you mix them up. */
export function SameShapePlugs({ missing }: { /** The one this robot has no light for. */ missing: Slot }): JSX.Element {
  const [doing, setDoing] = useState<Slot>('stowed');
  const [mixed, setMixed] = useState<'right' | 'mixed'>('right');
  // Mixing up the first two, which every robot has.
  const wired = (slot: Slot): Slot => (mixed === 'right' ? slot : slot === 'stowed' ? 'collecting' : slot === 'collecting' ? 'stowed' : slot);
  const lit = doing === missing ? undefined : wired(doing);
  const y = (slot: Slot) => 46 + SLOTS.indexOf(slot) * 36;
  return (
    <Frame>
      <Choice<Slot> label="What the intake is doing" options={[['stowed', 'Stowed'], ['collecting', 'Collecting'], ['spitting', 'Spitting'], ['slow', 'Slow']]} value={doing} set={setDoing} />
      <svg viewBox="0 0 330 186" className={s.art} role="img" aria-label="Four identical plugs on the intake, in order: stowed, collecting, spitting and slow. A wire goes from each to a light. One has no light, so its wire goes nowhere. If two wires are swapped, the wrong light comes on.">
        <Text x={6} y={18} text="The intake says" bold />
        <Text x={324} y={18} text="The LEDs show" bold end />
        {SLOTS.map((slot) => {
          const on = slot === doing;
          const none = slot === missing;
          const to = wired(slot);
          return (
            <g key={slot}>
              <rect x="6" y={y(slot) - 13} width="104" height="26" rx="6" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? '#fff' : DIM} strokeWidth={on ? 2.5 : 1.5} />
              <Text x={58} y={y(slot) + 4} text={slot} middle bold={on} />
              <path d={none ? `M110 ${y(slot)}H176` : `M110 ${y(slot)}C176 ${y(slot)} 170 ${y(to)} 232 ${y(to)}`} fill="none" stroke={on ? '#fff' : INK} strokeWidth={on ? 3.5 : 1.8} opacity={on ? 1 : 0.5} />
              {none ? (
                <Text x={184} y={y(slot) + 4} text="no light for this" color={on ? '#fff' : INK} />
              ) : (
                <>
                  <circle cx="244" cy={y(slot)} r="11" fill={lit === slot ? COLORS[slot] : '#26282c'} stroke={lit === slot ? '#fff' : DIM} strokeWidth="2" />
                  <Text x={262} y={y(slot) + 4} text={slot} bold={lit === slot} />
                </>
              )}
            </g>
          );
        })}
      </svg>
      <Choice<'right' | 'mixed'> label="How you wired them" options={[['right', 'In order'], ['mixed', 'Two swapped']]} value={mixed} set={setMixed} />
      <Say>{doing === missing ? 'This robot has no light for that. Its plug still needs something in it: a function that does nothing.' : lit !== doing ? 'The wrong light is on. It still builds, because every plug is the same shape.' : 'The right light. Try a different one, then swap two wires.'}</Say>
    </Frame>
  );
}
