import { useState, type JSX } from 'react';
import { Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { Pad, type Key } from './pad';

/** What goes wrong in a match, and what the operator reaches for. */
const TROUBLE: { problem: string; keys: Key[]; on: string; fix: string }[] = [
  { problem: 'Shots fall short', keys: ['Y'], on: 'Y', fix: 'Each press makes the wheel a little faster. X makes it slower again.' },
  { problem: 'Shots go too flat', keys: ['A'], on: 'A', fix: 'Each press lowers the hood angle a little, so fuel leaves more steeply. B raises it.' },
  { problem: 'Fuel is stuck on the floor', keys: ['down', 'up'], on: 'D-pad down, then up', fix: 'Backward works it loose. Then slowly forward, to see if it moves freely.' },
  { problem: 'The hood’s angle is wrong', keys: ['left'], on: 'D-pad left', fix: 'The hood pushes gently against its stop. That spot is zero, so now it knows where it is.' },
  { problem: 'The intake’s position is wrong', keys: ['right'], on: 'D-pad right', fix: 'The same trick for the intake: pull in until it hits the stop, and call that zero.' },
  { problem: 'Finding zero doesn’t work either', keys: ['leftStick', 'rightStick', 'start'], on: 'Stick clicks, then Start', fix: 'Move the intake in by hand, slowly. Start then says “this is all the way in.”' },
  { problem: 'The shooter should rest', keys: ['back'], on: 'Back', fix: 'Puts the shooter away without waiting for a shot to end.' },
];

/** The operator's controls, sorted by what went wrong instead of by button. */
export function WhatWentWrong(): JSX.Element {
  const [i, setI] = useState(0);
  const now = TROUBLE[i];
  return (
    <Frame>
      <div className={s.controls} role="group" aria-label="What went wrong" style={{ gap: '0.5rem' }}>
        {TROUBLE.map((x, k) => (
          <button key={x.problem} type="button" aria-pressed={k === i} style={k === i ? { background: '#1c5cab', borderColor: '#86b6ef' } : undefined} onClick={() => setI(k)}>
            {x.problem}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 330 176" className={s.art} role="img" aria-label={`The operator's controller. For “${now.problem}”, use ${now.on}.`}>
        <Pad lit={now.keys} />
        <Text x={165} y={172} text={now.on} middle bold color="#fff" />
      </svg>
      <p className={s.say} aria-live="polite">
        {now.fix}
      </p>
    </Frame>
  );
}
