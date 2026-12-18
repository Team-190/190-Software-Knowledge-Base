import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

/** A race ends when its first command ends, and stops the others. finallyDo runs however the sequence ends. */
export function RaceThenCleanUp(): JSX.Element {
  const [early, setEarly] = useState(false);
  const end = early ? 1.3 : 2.2;
  return (
    <Frame>
      <Check label="Let go before the coral arrives" on={early} set={setEarly} />
      <Timeline
        aria-label="StackUp's intake: mark intaking, send the elevator down and wait for it, then race the manipulator and the funnel. When one ends, both stop. Finally, intaking is cleared, even when the driver lets go early."
        seconds={3}
        marks={early ? [{ at: 1.3, text: 'let go', color: ORANGE }] : [{ at: 2.2, text: 'coral in' }]}
        rows={[
          { name: 'Intaking = true', bars: [{ from: 0, to: end, color: BLUE }] },
          { name: 'Elevator down', bars: [{ from: 0, to: 0.7, text: 'until there', color: BLUE }] },
          { name: 'Manipulator', bars: [{ from: 0.7, to: end, text: early ? 'cancelled' : 'until coral', color: early ? DIM : GREEN }] },
          { name: 'Funnel', bars: [{ from: 0.7, to: end, text: early ? 'cancelled' : 'stopped too', color: DIM }] },
          { name: 'finallyDo', bars: [{ from: end, to: end + 0.08, text: 'intaking = false', color: GREEN }] },
        ]}
      />
      <Say>{early ? 'Cancelled partway: the race never finished, but finallyDo still clears the flag.' : 'The manipulator has the coral, so the race is over, and the funnel stops with it.'}</Say>
    </Frame>
  );
}
