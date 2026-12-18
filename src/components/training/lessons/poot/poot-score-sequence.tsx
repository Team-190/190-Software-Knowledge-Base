import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

type Level = 'L1' | 'L2' | 'L3' | 'L4';

/** Two different commands, picked when it starts: L1 is scored straight away, the rest align to a post first. */
export function OneOfTwo(): JSX.Element {
  const [level, setLevel] = useState<Level>('L3');
  const low = level === 'L1';
  return (
    <Frame>
      <Choice<Level> label="Selected height" options={[['L1', 'L1'], ['L2', 'L2'], ['L3', 'L3'], ['L4', 'L4']]} value={level} set={setLevel} />
      <Timeline
        aria-label="The score command for the selected height. For L2 to L4: move toward the height, auto-align until at the post, then the score state. For L1: only the L1 score state."
        seconds={3}
        rows={
          low
            ? [{ name: 'L1_SCORE', bars: [{ from: 0, to: 3, text: 'until let go', color: ORANGE }] }]
            : [
                { name: 'Toward the height', bars: [{ from: 0, to: 0.05, color: BLUE }] },
                { name: 'Auto-align', bars: [{ from: 0.05, to: 1.6, text: 'until at the post', color: BLUE }] },
                { name: `${level}_SCORE`, bars: [{ from: 1.6, to: 1.7, color: GREEN }] },
              ]
        }
      />
      <Say>{low ? 'L1 is the trough: no post to line up with, so it skips straight to scoring.' : 'Everything moves toward the height first, so it’s ready by the time the robot is lined up.'}</Say>
    </Frame>
  );
}
