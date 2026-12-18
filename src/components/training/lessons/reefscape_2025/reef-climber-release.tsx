import { useState, type JSX } from 'react';
import { GREEN, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Spool } from './winch';

const DONE = 20;

/** Unwind gently until the spool has turned far enough, then stop. "Then stop" is the second half of runEnd. */
export function UnwindUntil(): JSX.Element {
  const [end, setEnd] = useState(true);
  const [on, setOn] = useState(false);
  const [rad, setRad] = useState(0);
  const finished = rad >= DONE;
  const volts = on && (!finished || !end) ? 1 : 0;
  const stillOn = on && finished && !end;
  const box = useFrames((dt) => on && (!finished || stillOn) && setRad((r) => Math.min(60, r + dt * 9)));
  return (
    <Frame box={box}>
      <Check label="Stop the motor when it ends" on={end} set={setEnd} />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The climber's winch spool, unwinding at 1 volt. The command ends at 20 radians; with an end action, the motor stops there.">
        <Spool x={120} y={70} radians={rad} volts={stillOn ? 1 : volts} />
        <Text x={200} y={50} text="ends at" color={INK} />
        <Text x={200} y={70} text={`${DONE} rad`} bold color={finished ? GREEN : '#fff'} />
      </svg>
      <div className={s.controls}>
        <button
          type="button"
          onClick={() => {
            setRad(0);
            setOn(true);
          }}
        >
          Release
        </button>
      </div>
      <Say>{!on ? 'Press release.' : !finished ? 'Unwinding gently, at 1 V.' : stillOn ? 'The command ended, but nothing set the motor to 0 V. It keeps unwinding.' : 'It reached 20 radians, the command ended, and the end action stopped the motor.'}</Say>
    </Frame>
  );
}
