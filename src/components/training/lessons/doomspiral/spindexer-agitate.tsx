import { useState, type JSX } from 'react';
import { BLUE, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Timeline } from '../timeline';
import { OFF, Spindexer } from './spindexer';

const LONG = 2;
/** Setting a voltage takes no time, so without a wait the second one wipes out the first. */
export function GiveItTime(): JSX.Element {
  const [wait, setWait] = useState(0);
  const [again, setAgain] = useState(false);
  const [t, setT] = useState(0);
  const [angle, setAngle] = useState(0);
  const at = (x: number) => {
    if (wait === 0) return -4;
    const part = x % (2 * wait);
    if (!again && x >= 2 * wait) return -4;
    return part < wait ? 4 : -4;
  };
  const box = useFrames((dt) => {
    setAngle(angle + at(t) * 40 * dt);
    setT((t + dt) % LONG);
  });
  const bars = [];
  if (wait === 0) bars.push({ from: 0, to: LONG, text: 'backward', color: ORANGE });
  else
    for (let i = 0; i * wait < LONG - 0.001; i++) {
      const back = i % 2 === 1 || (!again && i >= 2);
      bars.push({ from: i * wait, to: Math.min(LONG, (i + 1) * wait), text: back ? 'back' : 'fwd', color: back ? ORANGE : BLUE });
    }
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 188" className={s.art} role="img" aria-label="The spindexer from above, turning forward and backward to shake fuel loose">
        <Spindexer volts={{ ...OFF, spindexer: at(t) }} turned={{ ...OFF, spindexer: angle }} />
      </svg>
      <Timeline aria-label="Which way the spindexer turns over two seconds" seconds={LONG} rows={[{ name: 'Spindexer', bars }]} now={t} />
      <Slide name="Wait between" min={0} max={0.5} step={0.05} value={wait} set={setWait} says={`${wait.toFixed(2)} s`} />
      <div className={s.controls}>
        <Check label="Repeat" on={again} set={setAgain} />
      </div>
      <Say>{wait === 0 ? 'Forward, then backward right away. The motor never gets to go forward at all.' : !again ? 'One shake, and then it keeps going backward. Nobody told it to start over.' : wait < 0.15 ? 'That’s too quick to move anything. The motor just hums.' : 'Back and forth, until something else takes over.'}</Say>
    </Frame>
  );
}
