import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

/** Remember where the roller is just before it turns, or "how far" has nothing to measure from. */
export function RememberThenTurn(): JSX.Element {
  const [remember, setRemember] = useState(true);
  const end = remember ? 1.15 : 3;
  return (
    <Frame>
      <Check label="Remember the roller's position first" on={remember} set={setRemember} />
      <Timeline
        aria-label="The steps that flip the algae arm, in order: a short pause, mark it not there, remember the roller's position, run the roller backward until it has turned 10 radians, then mark it there."
        seconds={3}
        rows={[
          { name: 'Pause', bars: [{ from: 0, to: 0.05 }] },
          { name: 'Mark “not there”', bars: [{ from: 0.05, to: 0.1 }] },
          { name: 'Remember position', bars: remember ? [{ from: 0.1, to: 0.15 }] : [] },
          { name: 'Roller at −2 V', bars: [{ from: 0.15, to: end, text: remember ? 'until 10 rad back' : 'measuring from an old start', color: remember ? GREEN : ORANGE }] },
          { name: 'Mark “there”', bars: remember ? [{ from: end, to: end + 0.05 }] : [] },
        ]}
      />
      <Say>{remember ? 'Every flip measures from the roller’s position just before it, so each flip turns the same amount.' : 'Without it, the distance is measured from wherever the last flip started. The roller has turned plenty since, so this flip stops at the wrong place, or never.'}</Say>
    </Frame>
  );
}
