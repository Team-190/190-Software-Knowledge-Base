import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

type Level = 'top' | 'bottom';

/** After grabbing, two things at once: back away, and pick where the arm goes from whether it got the ball. */
export function BackAwayAndDecide(): JSX.Element {
  const [level, setLevel] = useState<Level>('top');
  const [got, setGot] = useState(true);
  const lv = level === 'top' ? 'L3' : 'L2';
  return (
    <Frame>
      <Choice<Level> label="Algae on this face" options={[['top', 'Top'], ['bottom', 'Bottom']]} value={level} set={setLevel} />
      <Check label="It has the algae" on={got} set={setGot} />
      <Timeline
        aria-label="Algae from the reef: align, intake at the level's state until the robot has algae, then in parallel back away for a moment and, after a quarter second, go to STOW_UP with algae or to the level's acquisition state without."
        seconds={3}
        rows={[
          { name: 'Align to the algae', bars: [{ from: 0, to: 0.9, color: BLUE }] },
          { name: `INTAKE_REEF_${lv}`, bars: [{ from: 0.9, to: 1.7, text: 'until it has algae', color: BLUE }] },
          { name: 'Back away', bars: [{ from: 1.7, to: 2.4, color: GREEN }] },
          { name: got ? 'STOW_UP' : `REEF_ACQUISITION_${lv}`, bars: [{ from: 1.95, to: 2.05, color: got ? GREEN : ORANGE }] },
        ]}
      />
      <Say>{got ? 'With the ball: stow up, carrying it, while the robot backs off the reef.' : 'Without it: stay ready at the acquisition state to try again.'}</Say>
    </Frame>
  );
}
