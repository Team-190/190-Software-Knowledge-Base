import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

type When = 'end' | 'close';

/** The edge's command waits for everything to settle. The rollers can start as soon as the part that matters is close enough. */
export function CloseEnoughToScore(): JSX.Element {
  const [when, setWhen] = useState<When>('end');
  const start = when === 'end' ? 0.9 : 0.4;
  return (
    <Frame>
      <Choice<When> label="Score once" options={[['end', 'The edge has finished'], ['close', 'The elevator is there']]} value={when} set={setWhen} />
      <Timeline
        aria-label="Moving to SCORE L4. The edge command lasts until 0.9 seconds while everything settles; the elevator is at its goal at 0.4 seconds. The scoring rollers start at one of those two times."
        seconds={1.5}
        rows={[
          { name: 'Edge to SCORE_L4', bars: [{ from: 0, to: 0.9, text: 'settling', color: BLUE }] },
          { name: 'Elevator there', bars: [{ from: 0.4, to: 1.5, color: GREEN }] },
          { name: 'Score rollers', bars: [{ from: start, to: start + 0.4, text: 'score', color: when === 'close' ? GREEN : ORANGE }] },
        ]}
      />
      <Say>{when === 'end' ? 'Correct, but slow: the coral waits half a second for parts that don’t matter to scoring.' : 'Half a second sooner. For a move to scoring, only the elevator has to be there.'}</Say>
    </Frame>
  );
}
