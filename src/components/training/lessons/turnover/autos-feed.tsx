import { useState, type JSX } from 'react';
import { FUEL, GREEN } from '../../figure/art';
import { Choice } from '../Frame';
import { TURNOVER } from '../rebuilt_2026/routes';
import { Trip } from '../rebuilt_2026/trip';

/** Most of this auto is in the path files. Watch what they ask for, and write only what's missing. */
export function ThePathDoesIt(): JSX.Element {
  const [kind, setKind] = useState<'FULL' | 'MIDDLE'>('FULL');
  return (
    <Trip
      key={kind}
      top={<Choice<'FULL' | 'MIDDLE'> label="Which auto" options={[['FULL', 'Feed Full Left'], ['MIDDLE', 'Feed Middle Left']]} value={kind} set={setKind} />}
      label="The two paths of a feeding auto on the blue half of the field, with a color wherever the path asks for a named command."
      colors={{ HOLD: '#86b6ef', HOLD_WHILE_INTAKE: FUEL, SCORE_OR_FEED: GREEN }}
      names="yellow: collecting · green: feeding"
      steps={[
        { name: 'Set up', long: 0.5, say: 'Your code: tell it where it starts, and deploy.' },
        { name: 'Path 1', route: TURNOVER.FOLLOW_FEED_1, say: 'The path asks for HOLD, DEPLOY and HOLD_WHILE_INTAKE on the way.' },
        { name: 'Path 2', route: TURNOVER[`FOLLOW_FEED_${kind}_2`], say: 'It collects and shoots at the same time. Out here, scoring becomes feeding, so the fuel lands on your side.' },
        { name: 'Score or feed', long: 3, say: 'Your code again: keep shooting until auto is over.' },
      ]}
    />
  );
}
