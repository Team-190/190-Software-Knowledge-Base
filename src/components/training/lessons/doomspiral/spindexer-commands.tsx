import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { add, OFF, Spindexer } from './spindexer';

/** Shoot first, then ask for only the spindexer. The two rollers keep their old voltage unless you change it. */
export function LeftRunning(): JSX.Element {
  const [volts, setVolts] = useState(OFF);
  const [zero, setZero] = useState(false);
  const [last, setLast] = useState<'all' | 'only' | 'stop'>();
  const [turned, setTurned] = useState(OFF);
  const box = useFrames((dt) => (volts.spindexer || volts.kicker) && setTurned(add(turned, volts, dt)));
  const rest = zero ? { kicker: 0, feeder: 0 } : { kicker: volts.kicker, feeder: volts.feeder };
  const press = (what: 'all' | 'only' | 'stop') => {
    setLast(what);
    setVolts(what === 'all' ? { spindexer: 8, kicker: 8, feeder: 8 } : { spindexer: what === 'only' ? 4 : 0, ...rest });
  };
  const leak = last !== undefined && last !== 'all' && volts.kicker > 0;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 188" className={s.art} role="img" aria-label="The spindexer, kicker and feeder with their voltages. After shooting, asking for only the spindexer leaves the kicker and feeder running, unless the command sets them to 0.">
        <Spindexer volts={volts} turned={turned} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => press('all')}>
          Shoot
        </button>
        <button type="button" onClick={() => press('only')}>
          Only spindexer
        </button>
        <button type="button" onClick={() => press('stop')}>
          Stop
        </button>
      </div>
      <div className={s.controls}>
        <Check label="Also set the rollers to 0" on={zero} set={setZero} />
      </div>
      <Say>{!last ? 'Shoot, then press one of the others.' : last === 'all' ? 'All three turn. Now press “Only spindexer”.' : leak ? 'The rollers never heard about it, so they’re still running. Fuel sneaks into the shooter!' : last === 'only' ? 'Only the floor turns. The fuel stays inside.' : 'Everything is still.'}</Say>
    </Frame>
  );
}
