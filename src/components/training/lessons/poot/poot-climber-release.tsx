import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Timeline } from '../timeline';
import s from '../lessons.module.css';

/** Roller first, then unwind until deployed or overridden. Ready is set however the unwinding ends. */
export function ReadyEitherWay(): JSX.Element {
  const [override, setOverride] = useState(false);
  const [finallyDo, setFinallyDo] = useState(true);
  const end = override ? 1.4 : 2.6;
  return (
    <Frame>
      <div className={s.controls}>
        <Check label="Driver overrides early" on={override} set={setOverride} />
        <Check label="Mark ready in finallyDo" on={finallyDo} set={setFinallyDo} />
      </div>
      <Timeline
        aria-label="The release in order: the cage roller is set to 12 volts once, then the winch unwinds at minus 1 volt until deployed or overridden. After that, RobotState is told the climber is ready."
        seconds={3.4}
        marks={[{ at: end, text: override ? 'override' : 'deployed' }]}
        rows={[
          { name: 'Cage roller', bars: [{ from: 0, to: 3.4, text: '12 V', color: GREEN }] },
          { name: 'Winch', bars: [{ from: 0.05, to: end, text: '−1 V, unwinding' }] },
          { name: 'Climber ready?', bars: [{ from: end, to: 3.4, text: finallyDo ? 'yes' : 'never told', color: finallyDo ? GREEN : ORANGE }] },
        ]}
      />
      <Say>{!finallyDo && override ? 'Overridden, and nobody said it was ready: the climb never starts.' : !finallyDo ? 'Nobody told RobotState, so the climb button does nothing.' : override ? 'Cut short by the override, and still marked ready.' : 'Deployed, then marked ready.'}</Say>
    </Frame>
  );
}
