import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

/** Two questions give four boxes. Holding the invert button swaps the two columns. */
export function FourBoxes(): JSX.Element {
  const [zone, setZone] = useState(true);
  const [invert, setInvert] = useState(false);
  const [seen, setSeen] = useState<string[]>(['truefalse']);
  const pick = (z: boolean, i: boolean) => {
    setZone(z);
    setInvert(i);
    setSeen((v) => (v.includes(`${z}${i}`) ? v : [...v, `${z}${i}`]));
  };
  const score = zone !== invert;
  return (
    <Frame>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="A table with two rows, normal and invert held, and two columns, in our zone and outside it. Boxes fill in with SCORE or FEED as you try them.">
        <Text x={160} y={18} text="in our zone" middle bold={zone} color={zone ? '#fff' : INK} />
        <Text x={268} y={18} text="outside it" middle bold={!zone} color={!zone ? '#fff' : INK} />
        {[false, true].map((inv, r) => (
          <g key={String(inv)}>
            <Text x={4} y={56 + r * 60} text={inv ? 'invert held' : 'normal'} bold={invert === inv} color={invert === inv ? '#fff' : INK} />
            {[true, false].map((z, c) => {
              const on = z === zone && inv === invert;
              return (
                <g key={String(z)}>
                  <rect x={108 + c * 108} y={28 + r * 60} width="104" height="50" rx="8" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth={on ? 3 : 1.5} />
                  <Text x={160 + c * 108} y={58 + r * 60} text={seen.includes(`${z}${inv}`) ? (z !== inv ? 'SCORE' : 'FEED') : '?'} middle bold color={on ? '#fff' : INK} />
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <div className={s.controls}>
        <Check label="In our zone" on={zone} set={(v) => pick(v, invert)} />
        <Check label="Hold invert" on={invert} set={(v) => pick(zone, v)} />
      </div>
      <Say>{seen.length < 4 ? 'Find all four.' : invert ? `The driver wants the opposite of normal, so it ${score ? 'scores' : 'feeds'} here.` : `No button held, so the zone decides: ${score ? 'score' : 'feed'}.`}</Say>
    </Frame>
  );
}
