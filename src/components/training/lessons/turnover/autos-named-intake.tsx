import { useState, type JSX } from 'react';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts } from '../parts';

type State = { linkage: string; rollers: string; shooter: string };
const START: State = { linkage: 'stowed', rollers: 'stopped', shooter: 'stowed' };
const NAMES: Record<string, { now: Partial<State>; say: string }> = {
  HOLD: { now: { shooter: 'stowed, not feeding' }, say: 'HOLD only puts the shooter away. It doesn’t touch the intake.' },
  HOLD_WHILE_INTAKE: { now: { shooter: 'stowed, not feeding', rollers: 'collecting' }, say: 'This one turns the rollers on too. The linkage stays where it was.' },
  DEPLOY: { now: { linkage: 'out', rollers: 'collecting' }, say: 'The intake goes out with its rollers on. The shooter doesn’t notice.' },
  STOP_ROLLER: { now: { rollers: 'held at 0 V' }, say: 'The rollers stay at 0 V until another name changes them.' },
};
/** Each name changes a few things and leaves the rest alone. What the path asked for before still counts. */
export function WhatEachChanges(): JSX.Element {
  const [state, setState] = useState(START);
  const [last, setLast] = useState('');
  const changed = NAMES[last]?.now ?? {};
  return (
    <Frame>
      <div className={s.controls}>
        {Object.keys(NAMES).map((name) => (
          <button
            key={name}
            type="button"
            className={s.code}
            onClick={() => {
              setState({ ...state, ...NAMES[name].now });
              setLast(name);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 330 110" className={s.art} role="img" aria-label="What the intake's linkage, its rollers, and the shooter are doing. The rows that just changed are blue.">
        <Parts rows={(['linkage', 'rollers', 'shooter'] as const).map((k) => ({ name: { linkage: 'Linkage', rollers: 'Intake rollers', shooter: 'Shooter and clopper' }[k], does: state[k], is: k in changed ? 'on' : 'off' }))} />
      </svg>
      <Say>{NAMES[last]?.say ?? 'You’re the path. Ask for DEPLOY, then STOP_ROLLER, then HOLD.'}</Say>
    </Frame>
  );
}
