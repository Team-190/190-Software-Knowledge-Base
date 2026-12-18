import { useState, type JSX } from 'react';
import { Choice, Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { add, OFF, Spindexer } from './spindexer';

/** The kicker and the feeder take the same kind of plug. Swap them, and each one obeys the other's orders. */
export function SwappedPlugs(): JSX.Element {
  const [plugs, setPlugs] = useState<'right' | 'swapped'>('swapped');
  const [run, setRun] = useState<'kicker' | 'feeder'>();
  const [turned, setTurned] = useState(OFF);
  const moves = run && (plugs === 'right' ? run : run === 'kicker' ? 'feeder' : 'kicker');
  const volts = { ...OFF, ...(moves && { [moves]: 6 }) };
  const box = useFrames((dt) => moves && setTurned(add(turned, volts, dt)));
  return (
    <Frame box={box}>
      <Choice<'right' | 'swapped'> label="Order of the two plugs" options={[['right', 'Kicker, feeder'], ['swapped', 'Feeder, kicker']]} value={plugs} set={setPlugs} />
      <svg viewBox="0 0 330 188" className={s.art} role="img" aria-label="The spindexer with the kicker and feeder next to it. With the plugs swapped, running the kicker turns the feeder.">
        <Spindexer volts={volts} turned={turned} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setRun('kicker')}>
          Code runs the kicker
        </button>
        <button type="button" onClick={() => setRun('feeder')}>
          Code runs the feeder
        </button>
      </div>
      <Say>{!run ? 'Both plugs are the same type, so Java accepts them in either order. Run one.' : plugs === 'right' ? `The ${run} turns, like it should.` : `The code says “${run}”, and the ${moves} turns. Nothing warned you.`}</Say>
    </Frame>
  );
}
