import clsx from 'clsx';
import { useState, type JSX } from 'react';
import { delay, runLoops, type Job } from './model/loop';
import { Button, Note, Stat, Stats } from './ui';
import s from './interactive.module.css';

type Props = { /** In the order the reader finds them. */ jobs: Job[] };

/** One pass of the robot loop at a time, in whatever order the reader puts the jobs. */
export default function LoopStepper({ jobs: start }: Props): JSX.Element {
  const [jobs, setJobs] = useState(start);
  const [step, setStep] = useState(0);
  const loop = Math.floor(step / jobs.length);
  const at = step % jobs.length;
  // Three loops in, so nothing is blamed on the first loop having no "last time".
  const done = runLoops(jobs, loop + 4)[loop + 3];
  const move = (i: number, by: number) => {
    const next = [...jobs];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setJobs(next);
    setStep(0);
  };
  const late = delay(jobs);
  return (
    <>
      <ol className={s.jobs}>
        {jobs.map((j, i) => {
          const ran = i < at || (at === 0 && step > 0);
          const old = done[i].stale;
          return (
            <li key={j.name} className={clsx(i === (step ? (at || jobs.length) - 1 : -1) && s.current)}>
              <span className={s.moves}>
                <button type="button" aria-label={`Move "${j.name}" up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  ▲
                </button>
                <button type="button" aria-label={`Move "${j.name}" down`} disabled={i === jobs.length - 1} onClick={() => move(i, 1)}>
                  ▼
                </button>
              </span>
              <span>
                <strong>{j.name}</strong>
                <small>
                  {j.reads?.length ? `uses ${j.reads.join(', ')}` : ''}
                  {j.reads?.length && j.writes?.length ? ' · ' : ''}
                  {j.writes?.length ? `makes ${j.writes.join(', ')}` : ''}
                </small>
              </span>
              {ran && (old.length ? <em className={s.no}>✕ used last loop’s {old.join(', ')}</em> : <em className={s.yes}>✓ fresh</em>)}
            </li>
          );
        })}
      </ol>
      <div className={s.pads}>
        <Button main onClick={() => setStep(step + 1)}>
          Run the next job
        </Button>
        <Button onClick={() => setStep((loop + 1) * jobs.length)}>Finish this loop</Button>
      </div>
      <Stats>
        <Stat label="Loop" value={`${loop + 1}, at ${(loop * 20).toFixed(0)} ms`} />
        <Stat label="Robot reacts" value={step < jobs.length ? 'finish a loop to see' : late ? `${late} ${late === 1 ? 'loop' : 'loops'} late (${late * 20} ms)` : 'the same loop'} good={step < jobs.length ? undefined : !late} />
      </Stats>
      <Note>{step === 0 ? 'Use the arrows to change the order, then run the jobs.' : ''}</Note>
    </>
  );
}
