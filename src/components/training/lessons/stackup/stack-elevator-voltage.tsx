import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Frame, Say, useFrames } from '../Frame';
import { Hold } from '../horse/pad';
import { Lift } from '../reefscape_2025/elevator';
import { Choice } from '../Frame';
import s from '../lessons.module.css';

type How = 'run' | 'runEnd';

/** Hold to raise the elevator by hand. Without an end action, the last voltage stays on after you let go. */
export function LetGoStops(): JSX.Element {
  const [how, setHow] = useState<How>('run');
  const [held, setHeld] = useState(false);
  const [volts, setVolts] = useState(0);
  const [at, setAt] = useState(20);
  const box = useFrames((dt) => setAt((a) => Math.max(0, Math.min(150, a + volts * dt * 12))));
  const hold = (on: boolean) => {
    setHeld(on);
    if (on) setVolts(3);
    else if (how === 'runEnd') setVolts(0);
  };
  const runaway = !held && volts !== 0;
  return (
    <Frame box={box}>
      <Choice<How>
        label="Command"
        code
        options={[['run', 'run(...)'], ['runEnd', 'runEnd(...)']]}
        value={how}
        set={(v) => {
          setHow(v);
          setVolts(0);
          setAt(20);
        }}
      />
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="The elevator, raised by hand while a button is held. With runEnd it stops when the button is let go. With run alone, the motor keeps its last voltage and the carriage keeps rising.">
        <Lift x={165} floor={172} top={170} at={at} color={runaway ? ORANGE : GREEN} label={`${volts} V`} />
      </svg>
      <div className={s.controls}>
        <Hold on={held} set={hold}>
          Hold to raise
        </Hold>
      </div>
      <Say>{runaway ? 'Let go, and it keeps rising. Nothing set the motor back to 0 V.' : held ? 'Rising at 3 V.' : how === 'runEnd' ? 'The end action set 0 V when you let go.' : 'Hold the button, then let go.'}</Say>
    </Frame>
  );
}
