import { useState, type JSX } from 'react';
import { Choice, Frame, Say, Slide, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { add, OFF, Spindexer } from './spindexer';

type State = 'STOP' | 'SPINDEXER_ONLY' | 'OPEN_LOOP';
/** Two of the three states use the saved voltage. STOP ignores it, but doesn't forget it. */
export function SavedVolts(): JSX.Element {
  const [state, setState] = useState<State>('STOP');
  const [goal, setGoal] = useState(6);
  const [turned, setTurned] = useState(OFF);
  const v = state === 'STOP' ? 0 : goal;
  const volts = { spindexer: v, kicker: state === 'OPEN_LOOP' ? goal : 0, feeder: state === 'OPEN_LOOP' ? goal : 0 };
  const box = useFrames((dt) => v && setTurned(add(turned, volts, dt)));
  return (
    <Frame box={box}>
      <Choice<State> label="Spindexer state" options={[['STOP', 'STOP'], ['SPINDEXER_ONLY', 'Only the spindexer'], ['OPEN_LOOP', 'All three']]} value={state} set={setState} />
      <svg viewBox="0 0 330 188" className={s.art} role="img" aria-label="DoomSpiral's spindexer from above: a round floor with fuel on it, then the kicker and the feeder. In STOP nothing turns. In the other two states, the floor turns at the saved voltage.">
        <Spindexer volts={volts} turned={turned} />
      </svg>
      <Slide name="Saved voltage" min={0} max={12} value={goal} set={setGoal} says={`${goal} V`} />
      <Say>{state === 'STOP' ? `The saved voltage is ${goal}, but STOP doesn’t look at it.` : state === 'SPINDEXER_ONLY' ? 'The floor uses the saved voltage. Fuel goes around, and stays inside.' : 'The floor does the same thing as before! What’s different is the two rollers.'}</Say>
    </Frame>
  );
}
