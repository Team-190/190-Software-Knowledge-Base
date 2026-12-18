import type { JSX } from 'react';
import { Trouble } from '../rebuilt_2026/trouble';

/** The intake keys, found by what's going wrong instead of by number. */
export function IntakeTrouble(): JSX.Element {
  return (
    <Trouble
      start="Pick a problem, then look for the key that fixes it."
      keys={{
        B10: { on: 'go', does: 'hold fuel, and run the rollers' },
        D1: { on: 'roll', does: 'rollers in, while held' },
        E1: { on: '+', does: 'rollers faster' },
        E2: { on: '−', does: 'rollers slower' },
        F1: { on: 'in', does: 'linkage slowly in, while held' },
        F2: { on: 'out', does: 'linkage slowly out, while held' },
        G1: { on: 'shake', does: 'agitate, while held' },
        G2: { on: 'shake', does: 'agitate, while held' },
        G3: { on: 'shake', does: 'agitate, while held' },
        H9: { on: 'zero', does: 'say “this is all the way in”' },
      }}
      problems={[
        { problem: 'Fuel is stuck in the hopper', keys: ['G1', 'G2', 'G3'], fix: 'Three keys do the same thing, so it’s hard to miss in a hurry.' },
        { problem: 'Fuel slips under the roller', keys: ['E2', 'E1'], fix: 'Each press changes the roller speed a little, for the rest of the match.' },
        { problem: 'It won’t reach its position', keys: ['F1', 'F2'], fix: 'These skip the position goal and move the linkage by voltage. Letting go stops it.' },
        { problem: 'It thinks “in” is somewhere else', keys: ['H9'], fix: 'First pull it in by hand with F1. Then H9 calls that spot the stowed angle.' },
        { problem: 'The rollers aren’t running', keys: ['D1', 'B10'], fix: 'D1 only turns the rollers, while it’s held. B10 also gets the rest of the robot ready to collect.' },
      ]}
    />
  );
}
