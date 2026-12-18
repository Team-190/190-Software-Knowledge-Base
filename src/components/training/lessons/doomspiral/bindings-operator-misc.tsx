import type { JSX } from 'react';
import { Trouble } from '../rebuilt_2026/trouble';

/** Three fixes, each held until it's done. */
export function ThreeFixes(): JSX.Element {
  return (
    <Trouble
      start="Pick a problem, then look for the key that fixes it."
      keys={{ B10: { on: 'front', does: 'reset the heading' }, G8: { on: 'X', does: 'turn the wheels into an X' }, H10: { on: 'hood', does: 'find the hood’s zero' } }}
      problems={[
        { problem: 'Shots are high or low after a bump', keys: ['H10'], fix: 'The hood moves down until it hits its stop. That takes a moment, so keep holding.' },
        { problem: 'Another robot is pushing us', keys: ['G8'], fix: 'With the wheels in an X, they can’t roll any way. Let go to drive again.' },
        { problem: 'Forward isn’t forward anymore', keys: ['B10'], fix: 'Point the robot away from your wall first. Then this says: this way is forward.' },
      ]}
    />
  );
}
