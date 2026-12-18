import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';
import s from '../lessons.module.css';

type How = 'sequence' | 'parallel';

/** Stopping the roller takes one loop. In a sequence it's done first; in parallel, at the same moment. Either works, but only one waits for nothing. */
export function StopAndPull(): JSX.Element {
  const [how, setHow] = useState<How>('parallel');
  const start = how === 'parallel' ? 0 : 0.02;
  return (
    <Frame>
      <Choice<How> label="Put together with" options={[['parallel', 'parallel'], ['sequence', 'sequence']]} code value={how} set={setHow} />
      <Timeline
        aria-label="Two jobs: stop the cage roller, which takes one loop, and wind the winch at minus 12 volts until climbed. In parallel both start at once."
        seconds={3}
        marks={[{ at: 2.6, text: 'climbed' }]}
        rows={[
          { name: 'Cage roller to 0 V', bars: [{ from: 0, to: 0.06, color: GREEN }] },
          { name: 'Winch at −12 V', bars: [{ from: start, to: 2.6, text: 'until climbed', color: ORANGE }] },
        ]}
      />
      <Say>{how === 'parallel' ? 'Both start together. The command ends when the longer one, the winch, is done.' : 'Here a sequence would only be one loop slower. Parallel says what’s meant: these happen together.'}</Say>
    </Frame>
  );
}
