import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';

/** The hood pushes down until the current says it hit the stop. If something holds it up, a time limit is the only way out. */
export function HomeOrGiveUp(): JSX.Element {
  const [snag, setSnag] = useState<'free' | 'caught'>('free');
  const [limit, setLimit] = useState(3);
  const [t, setT] = useState(0);
  const still = useCalm();
  const box = useFrames((dt) => setT((v) => (v > 6 ? 0 : v + dt)));
  const time = still ? 5 : t;
  const stopAt = snag === 'free' ? 0 : 6; // degrees above the stop where the hood ends up
  const angle = Math.max(stopAt, 20 - time * 9);
  const stalled = angle === stopAt;
  const homed = snag === 'free' && stalled;
  const gaveUp = !homed && limit > 0 && time >= limit;
  const done = homed || gaveUp;
  const up = (angle * Math.PI) / 180;
  return (
    <Frame box={box}>
      <Choice<'free' | 'caught'> label="The hood" options={[['free', 'Free to move'], ['caught', 'A cable holds it up']]} value={snag} set={(v) => {
        setSnag(v);
        setT(0);
      }} />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The hood swinging down toward its hard stop. A clock shows how long homing has run, and whether it stopped because the hood hit the stop or because time ran out.">
        <path d="M60 120H200" stroke={DIM} strokeWidth="2" />
        <path d="M184 120V104" stroke={INK} strokeWidth="6" />
        <path d={`M90 118L${90 + 100 * Math.cos(up)} ${118 - 100 * Math.sin(up)}`} stroke={BLUE} strokeWidth="7" strokeLinecap="round" />
        {snag === 'caught' && <path d="M150 30Q160 70 150 96" stroke={ORANGE} strokeWidth="2.5" fill="none" />}
        <Text x={320} y={34} text={`time: ${Math.min(time, 6).toFixed(1)} s`} end bold />
        <Text x={320} y={56} text={stalled ? 'current: high (stalled)' : 'current: low (moving)'} end color={stalled ? ORANGE : DIM} />
        <Text x={320} y={78} text={homed ? 'hit the stop: zero set' : gaveUp ? 'gave up: zero not set' : limit > 0 || !stalled ? 'homing…' : 'homing… forever'} end bold color={homed ? GREEN : done ? ORANGE : INK} />
        <Text x={320} y={100} text={`hood ${angle.toFixed(0)}° above the stop`} end color={DIM} />
      </svg>
      <Slide name="Time limit" min={0} max={5} step={0.5} value={limit} set={setLimit} says={limit ? `${limit} s` : 'none'} />
      <Say>
        {snag === 'free'
          ? 'Free, it reaches the stop, the current jumps, and homing sets zero there. The time limit never matters.'
          : limit
            ? 'Caught, it stalls above the stop. The current looks the same as at the stop. With a limit, the command ends, and the operator can try again.'
            : 'Caught and with no limit, homing can push against the cable and never end. Nothing else can use the hood.'}
      </Say>
    </Frame>
  );
}
