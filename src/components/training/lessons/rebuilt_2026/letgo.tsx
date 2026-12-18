import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Hold, Pad, type Key } from '../horse/pad';
import s from '../lessons.module.css';
import { Parts } from '../parts';

export type Job = { name: string; /** While the button is held. */ held: string; /** After the release command runs. */ after: string; /** Stops by itself, because it checks the button every loop. */ itself?: boolean };

/** One button, and everything it started. Letting go only ends the command. The goals it set stay set. */
export function LetGo({ button, name, jobs, good }: { button: Key; name: string; jobs: Job[]; /** What to say when the release works. */ good: string }): JSX.Element {
  const [held, setHeld] = useState(false);
  const [release, setRelease] = useState(false);
  const [used, setUsed] = useState(false);
  const left = used && !held && !release;
  return (
    <Frame>
      <svg viewBox={`0 0 330 ${152 + jobs.length * 36}`} className={s.art} role="img" aria-label={`The driver's controller, and what ${name} starts. After letting go, the goals stay as they were, unless letting go has a command of its own.`}>
        <Pad lit={held ? [button] : []} />
        <Parts
          y={150}
          rows={jobs.map((j) => {
            const on = held || (left && !j.itself);
            return { name: j.name, does: on ? j.held : j.after, is: held ? 'on' : on ? 'bad' : used ? 'good' : 'off' };
          })}
        />
      </svg>
      <div className={s.controls}>
        <Hold
          on={held}
          set={(v) => {
            setHeld(v);
            setUsed(true);
          }}
        >
          Hold {name}
        </Hold>
        <Check
          label="Letting go has its own command"
          on={release}
          set={(v) => {
            setRelease(v);
            setUsed(false);
          }}
        />
      </div>
      <Say>{held ? 'Everything is running. Now let go.' : left ? 'The command ended, but the goals it set are still there. The robot keeps going.' : used ? good : 'Hold the button, then let go.'}</Say>
    </Frame>
  );
}
