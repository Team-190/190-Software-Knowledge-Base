import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Timeline, type Bar } from '../timeline';
import s from '../lessons.module.css';

type Event = 'coral' | 'locked' | 'cancel';
const AT: Record<Event, number> = { coral: 1.2, locked: 2.4, cancel: 1.8 };

/** The steps race the roller, so the roller stops when the steps end. Clean-up runs however it ends. */
export function RaceAndCleanUp(): JSX.Element {
  const [end, setEnd] = useState<'locked' | 'cancel'>('locked');
  const [clean, setClean] = useState(true);
  const stop = AT[end];
  const steps: Bar[] = [{ from: 0, to: 0.15, text: '' }, { from: 0.15, to: Math.min(stop, AT.coral), text: 'wait for coral', idle: true }];
  if (stop > AT.coral) steps.push({ from: AT.coral, to: AT.coral + 0.15 }, { from: AT.coral + 0.15, to: stop, text: 'wait', idle: true });
  const closed = stop > AT.coral;
  const after = clean ? 'open, 0 V' : closed ? 'stays closed, 12 V' : 'open, 12 V';
  return (
    <Frame>
      <div className={s.controls}>
        <Check label="Driver lets go early" on={end === 'cancel'} set={(on) => setEnd(on ? 'cancel' : 'locked')} />
        <Check label="Clean up at the end" on={clean} set={setClean} />
      </div>
      <Timeline
        aria-label="Over three seconds: the steps (open, wait for coral, close, wait for the manipulator) race the roller running at 12 V. Whichever way it ends, the clean-up opens the funnel and stops the roller, unless it's missing."
        seconds={3}
        marks={[{ at: stop, text: end === 'locked' ? 'manipulator has it' : 'let go' }]}
        rows={[
          { name: 'Steps', bars: steps },
          { name: 'Roller at 12 V', bars: [{ from: 0, to: stop, color: GREEN }] },
          { name: 'After it ends', bars: [{ from: stop, to: 3, text: after, color: clean ? GREEN : ORANGE }] },
        ]}
      />
      <Say>{!clean ? 'The command is over, but nothing put the funnel back: the motors keep their last goals.' : end === 'cancel' ? 'Cut off part way, and still tidied up.' : 'The steps finished, so the race ended the roller too. Then the clean-up ran.'}</Say>
    </Frame>
  );
}
