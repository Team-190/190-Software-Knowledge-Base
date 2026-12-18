import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

/** A command that requires the superstructure cancels whatever else was using it. Without that, an old sequence keeps going and undoes the new goal. */
export function OneOwner(): JSX.Element {
  const [requires, setRequires] = useState(true);
  return (
    <Frame>
      <Check label="runGoal requires the superstructure" on={requires} set={setRequires} />
      <Timeline
        aria-label="Two rows. A score sequence starts at 0 and would set L4 and then SCORE_L4. At 1 second the driver presses stow. If stow requires the superstructure, the sequence is cancelled; if not, the sequence later sets SCORE_L4 and the robot leaves stow."
        seconds={3}
        marks={[{ at: 1, text: 'driver: stow' }]}
        rows={[
          { name: 'Score sequence', bars: requires ? [{ from: 0, to: 1, text: 'L4…', color: ORANGE }] : [{ from: 0, to: 2, text: 'L4…', color: ORANGE }, { from: 2, to: 2.1, color: ORANGE }] },
          { name: 'Stow command', bars: [{ from: 1, to: 1.1, color: GREEN }] },
          { name: 'Goal', bars: requires ? [{ from: 0, to: 1, text: 'L4' }, { from: 1, to: 3, text: 'STOW_DOWN', color: GREEN }] : [{ from: 0, to: 1, text: 'L4' }, { from: 1, to: 2, text: 'STOW', color: GREEN }, { from: 2, to: 3, text: 'SCORE_L4', color: ORANGE }] },
        ]}
      />
      <Say>{requires ? 'Stow requires the superstructure, so the scheduler cancels the score sequence. Stow sticks.' : 'Nothing stopped the sequence. A second later it sets its next goal, and the robot leaves stow on its own.'}</Say>
    </Frame>
  );
}
