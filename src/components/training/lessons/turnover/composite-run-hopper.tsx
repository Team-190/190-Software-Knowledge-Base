import { useState, type JSX } from 'react';
import { ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Hopper, STOPPED, turn } from './clopper';

/** Two questions, three answers, and they can change in the middle of a shot. */
export function ThreeSituations(): JSX.Element {
  const [allowed, setAllowed] = useState(true);
  const [ready, setReady] = useState(false);
  const [turned, setTurned] = useState(STOPPED);
  const feed = allowed && ready;
  const volts = feed ? { floor: 9, top: 11, bottom: 11, side: 6 } : allowed ? { ...STOPPED, side: -5 } : STOPPED;
  const box = useFrames((dt) => (feed || allowed) && setTurned(turn(turned, volts, dt)));
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="Turnover's hopper from above. Allowed and ready: the floor, tunnel and wall all feed. Allowed but not ready: only the wall roller runs, backward. Not allowed: everything stops.">
        <Hopper id="three" volts={volts} turned={turned} fuel={[[122, 124], [154, 114], [188, 126], [138, 156], [174, 154]]} />
        {!feed && <Text x={159} y={35} text={allowed ? 'wait' : 'no!'} middle bold color={ORANGE} />}
      </svg>
      <div className={s.controls}>
        <Check label="Allowed to shoot" on={allowed} set={setAllowed} />
        <Check label="Shooter is ready" on={ready} set={setReady} />
      </div>
      <Say>{feed ? 'Everything feeds. But each shot slows the wheel, so “ready” can turn off at any moment. Untick it.' : allowed ? 'Almost. The floor and tunnel wait, and the side rollers back up so the fuel stays loose.' : 'Shooting isn’t allowed here, ready or not. Everything stops.'}</Say>
    </Frame>
  );
}
