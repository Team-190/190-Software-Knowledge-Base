import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { add, OFF, Spindexer } from './spindexer';

/** Ready and aimed: feed. Anything less: shake, so the fuel is loose when the moment comes. */
export function FeedOrShake(): JSX.Element {
  const [ready, setReady] = useState(false);
  const [aimed, setAimed] = useState(true);
  const [t, setT] = useState(0);
  const [turned, setTurned] = useState(OFF);
  const go = ready && aimed;
  const volts = go ? { spindexer: 12, kicker: 12, feeder: 12 } : { ...OFF, spindexer: t % 0.5 < 0.25 ? 4 : -4 };
  const box = useFrames((dt) => {
    setT(t + dt);
    setTurned(add(turned, volts, dt));
  });
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 188" className={s.art} role="img" aria-label="The spindexer from above. When the shooter is ready and the robot is aimed, everything turns forward. Otherwise only the floor moves, back and forth.">
        <Spindexer volts={volts} turned={turned} />
      </svg>
      <div className={s.controls}>
        <Check label="Shooter is ready" on={ready} set={setReady} />
        <Check label="Robot faces the hub" on={aimed} set={setAimed} />
      </div>
      <Say>{go ? 'Both are true, so it feeds. Another robot could bump you right now. Untick “faces the hub”.' : ready ? 'A perfect shot, in the wrong direction. It shakes the fuel loose and waits.' : aimed ? 'Aimed, but the wheel isn’t ready. It shakes the fuel loose and waits.' : 'Neither one. It shakes the fuel loose and waits.'}</Say>
    </Frame>
  );
}
