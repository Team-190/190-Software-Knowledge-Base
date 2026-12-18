import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts } from '../parts';

const WHY = ['The hood is still up. It’ll hit the trench on the way out.', 'The spindexer is still pushing fuel at the shooter.', 'The flywheel is still spinning. It drains the battery for the rest of the match.'];
const NAMES = ['Hood', 'Spindexer', 'Flywheel'];
/** Three things are running after a shot, and each one is a different kind of trouble. */
export function PutItAway(): JSX.Element {
  const [done, setDone] = useState([false, false, false]);
  const left = done.indexOf(false);
  return (
    <Frame>
      <svg viewBox="0 0 330 112" className={s.art} role="img" aria-label="The hood, spindexer and flywheel after a shot, each still running until you stop it">
        <Parts rows={NAMES.map((name, i) => ({ name, does: done[i] ? ['down', 'stopped', 'coasting to a stop'][i] : ['still up', 'still feeding', 'full speed'][i], is: done[i] ? 'good' : 'bad' }))} />
      </svg>
      <div className={s.controls}>
        {NAMES.map((name, i) => (
          <Check key={name} label={name} on={done[i]} set={(v) => setDone(done.map((d, j) => (i === j ? v : d)))} />
        ))}
      </div>
      <Say>{left < 0 ? 'Safe to drive away.' : WHY[left]}</Say>
    </Frame>
  );
}
