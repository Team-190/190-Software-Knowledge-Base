import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Panel } from '../rebuilt_2026/panel';
import { add, OFF, Spindexer } from './spindexer';

const KEYS = {
  B4: { on: '↻', does: 'spindexer slowly forward' },
  B5: { on: '↺', does: 'spindexer slowly backward' },
  B6: { on: '+', does: 'spindexer feeds faster' },
  B7: { on: '−', does: 'spindexer feeds slower' },
  C6: { on: '+', does: 'feeder faster' },
  C7: { on: '−', does: 'feeder slower' },
};
/** Setting a voltage happens once. The same command on release, with 0, is what stops it. */
export function ZeroToStop(): JSX.Element {
  const [volts, setVolts] = useState(0);
  const [held, setHeld] = useState('');
  const [zero, setZero] = useState(false);
  const [turned, setTurned] = useState(OFF);
  const [last, setLast] = useState('');
  const three = { ...OFF, spindexer: volts };
  const box = useFrames((dt) => volts && setTurned(add(turned, three, dt)));
  const hand = last === 'B4' || last === 'B5';
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 188" className={s.art} role="img" aria-label="DoomSpiral's spindexer from above. Holding a key turns it slowly. It only stops on release if letting go sends 0 volts.">
        <Spindexer volts={three} turned={turned} />
      </svg>
      <Panel
        keys={KEYS}
        held={held ? [held] : []}
        press={(key, down) => {
          setHeld(down ? key : '');
          setLast(key);
          if (key !== 'B4' && key !== 'B5') return;
          if (down) setVolts(key === 'B4' ? 4 : -4);
          else if (zero) setVolts(0);
        }}
      />
      <Check
        label="Letting go sends 0 V"
        on={zero}
        set={(v) => {
          setZero(v);
          setVolts(0);
          setLast('');
        }}
      />
      <Say>{!last ? 'Hold B4, then let go.' : !hand ? 'That changes the saved voltage for the next time it feeds. Nothing turns now.' : held ? 'Turning slowly by hand.' : volts ? 'You let go, and it’s still turning. It was told 4 V once, and nothing since.' : 'Letting go told it 0 V, so it stopped.'}</Say>
    </Frame>
  );
}
