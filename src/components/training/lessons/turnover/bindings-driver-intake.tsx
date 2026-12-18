import { useState, type JSX } from 'react';
import { calm, Frame, Say, useFrames } from '../Frame';
import { Hold } from '../horse/pad';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from '../rebuilt_2026/fourbar';

/** Held buttons that move by voltage. 0 V stops the motor where it is. It doesn't go back. */
export function StaysPut(): JSX.Element {
  const [at, setAt] = useState(DOWN);
  const [squeeze, setSqueeze] = useState(false);
  const [spit, setSpit] = useState(false);
  const [spin, setSpin] = useState(0);
  const box = useFrames((dt) => {
    if (squeeze) setAt(Math.max(IN, at - dt * 45));
    if (spit) setSpin(spin - dt * 400);
  });
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The intake from the side. Holding A spins its roller backward. Holding X or Y pulls the intake in slowly, and letting go leaves it wherever it got to.">
        <Linkage position={at} rollers={spit ? 'out' : 'off'} spin={spin} />
      </svg>
      <div className={s.controls}>
        <Hold on={spit} set={setSpit}>
          Hold A
        </Hold>
        <Hold
          on={squeeze}
          set={(v) => {
            setSqueeze(v);
            if (v && calm()) setAt(Math.max(IN, at - 30));
          }}
        >
          Hold X or Y
        </Hold>
        <button type="button" onClick={() => setAt(DOWN)}>
          Deploy again
        </button>
      </div>
      <Say>{spit ? 'The roller spits. The linkage doesn’t move.' : squeeze ? (at === IN ? 'All the way in.' : 'Coming in slowly, pushing fuel toward the floor.') : at < DOWN ? 'You let go, so the linkage got 0 V. It stays right here until somebody deploys it.' : 'Hold X or Y for a moment, then let go.'}</Say>
    </Frame>
  );
}
