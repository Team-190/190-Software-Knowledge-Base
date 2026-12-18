import { useState, type JSX } from 'react';
import { Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';
import { IntakeSide, OUT } from './intake';

type Intake = { out: boolean; rollers: 'IDLE' | 'INTAKE' | 'EXTAKE' };
const JOBS = { deployIntake: { out: true, rollers: 'IDLE' }, intakeCollect: { out: true, rollers: 'INTAKE' }, intakeStow: { out: false, rollers: 'IDLE' } } satisfies Record<string, Intake>;
type Job = keyof typeof JOBS;
/** What the intake might have been doing when the button was pressed. */
const STARTS: Intake[] = [
  { out: false, rollers: 'EXTAKE' },
  { out: true, rollers: 'INTAKE' },
  { out: false, rollers: 'IDLE' },
];

/** A job that sets both halves ends the same way however it starts. Half a job leaves something over. */
export function BothHalves(): JSX.Element {
  const [job, setJob] = useState<Job>('deployIntake');
  const [start, setStart] = useState(0);
  const [half, setHalf] = useState(false);
  const before = STARTS[start];
  const after: Intake = { out: JOBS[job].out, rollers: half ? before.rollers : JOBS[job].rollers };
  const left = after.rollers !== JOBS[job].rollers;
  const row = (y: number, title: string, i: Intake) => (
    <g transform={`translate(0 ${y})`}>
      <Text x={4} y={14} text={title} bold color="#fff" />
      <Text x={326} y={14} text={`${i.out ? 'INTAKE' : 'STOW'} · rollers ${i.rollers}`} end />
      <g transform="translate(0 16)">
        <IntakeSide out={i.out ? OUT : 0} rollers={i.rollers === 'INTAKE' ? 'in' : i.rollers === 'EXTAKE' ? 'out' : 'off'} />
      </g>
    </g>
  );
  return (
    <Frame>
      <Choice<Job> label="Command" code options={(Object.keys(JOBS) as Job[]).map((j) => [j, j])} value={job} set={setJob} />
      <svg viewBox="0 0 330 212" className={s.art} role="img" aria-label="The intake before and after a command. Before, it can be in any state. After, its extension and its rollers are both where the command put them, unless the command only sets the extension.">
        {row(0, 'Before', before)}
        {row(112, 'After', after)}
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setStart((start + 1) % STARTS.length)}>
          Start from something else
        </button>
        <Check label="Only set the extension" on={half} set={setHalf} />
      </div>
      <p className={s.say} aria-live="polite">
        {half ? (left ? 'The rollers are still doing whatever they were doing before. That’s half a job.' : 'This time it looks right, but only by luck. Start from something else.') : 'It sets both halves, so it always ends the same way, however it started.'}
      </p>
    </Frame>
  );
}
