import { useState, type JSX } from 'react';
import { Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import { Pad, type Key } from '../horse/pad';
import s from '../lessons.module.css';
import { Panel, type Keys } from '../rebuilt_2026/panel';

/** Every intake job, its key on the panel, and its button on the gamepad if it has one. */
const JOBS: { keys: string[]; on: string; pad?: Key; does: string; kind: string }[] = [
  { keys: ['B1'], on: 'stow', pad: 'leftTrigger', does: 'stow', kind: 'One press does it.' },
  { keys: ['B2'], on: '+', does: 'stow position up', kind: 'One press is one step.' },
  { keys: ['B3'], on: '−', does: 'stow position down', kind: 'One press is one step.' },
  { keys: ['C1'], on: 'out', pad: 'rightTrigger', does: 'deploy', kind: 'One press does it.' },
  { keys: ['C2'], on: '+', does: 'collect position up', kind: 'One press is one step.' },
  { keys: ['C3'], on: '−', does: 'collect position down', kind: 'One press is one step.' },
  { keys: ['D1'], on: 'in', pad: 'leftBumper', does: 'rollers in', kind: 'Only while held, so letting go needs a command too.' },
  { keys: ['D2'], on: 'spit', pad: 'rightBumper', does: 'rollers out', kind: 'Only while held, so letting go needs a command too.' },
  { keys: ['E1'], on: '+', does: 'rollers faster', kind: 'One press is one step.' },
  { keys: ['E2'], on: '−', does: 'rollers slower', kind: 'One press is one step.' },
  { keys: ['F1'], on: '←', pad: 'leftStick', does: 'linkage slowly in', kind: 'Only while held, so letting go needs a command too.' },
  { keys: ['F2'], on: '→', pad: 'rightStick', does: 'linkage slowly out', kind: 'Only while held, so letting go needs a command too.' },
  { keys: ['G1', 'G2', 'G3'], on: 'shake', does: 'agitate', kind: 'Only while held. It puts itself away when it ends.' },
  { keys: ['H9'], on: 'zero', pad: 'start', does: 'reset the zero', kind: 'One press does it.' },
];
const KEYS: Keys = Object.fromEntries(JOBS.flatMap((j) => j.keys.map((k) => [k, { on: j.on, does: j.does }])));

/** The same job from two places. Both buttons need a binding. */
export function TwoWaysToAsk(): JSX.Element {
  const [i, setI] = useState(6);
  const job = JOBS[i];
  return (
    <Frame>
      <Panel keys={KEYS} held={job.keys} press={(key, down) => down && setI(JOBS.findIndex((j) => j.keys.includes(key)))} />
      <svg viewBox="0 0 330 172" className={s.art} role="img" aria-label={`The operator's gamepad. ${job.pad ? `One of its buttons also does this: ${job.does}.` : `Nothing on it does this: ${job.does}.`}`}>
        <Pad lit={job.pad ? [job.pad] : []} />
        <Text x={165} y={168} text={job.pad ? `${job.does}, from either one` : `${job.does}, only on the panel`} middle bold color="#fff" />
      </svg>
      <Say>{job.kind}</Say>
    </Frame>
  );
}
