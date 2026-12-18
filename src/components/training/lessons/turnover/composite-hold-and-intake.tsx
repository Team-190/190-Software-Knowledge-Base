import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

const L = 0.02;
/** Stopping the motors isn't enough while the shooter's state still says SCORE: periodic() starts them again. */
export function StateFirst(): JSX.Element {
  const [first, setFirst] = useState<'stop' | 'idle'>('stop');
  const ok = first === 'idle';
  return (
    <Frame>
      <Choice<'stop' | 'idle'> label="What the command does" options={[['stop', 'Only stop the motors'], ['idle', 'Go IDLE, then stop them']]} value={first} set={setFirst} />
      <Timeline
        aria-label="Five loops of the robot. If the command only stops the motors, periodic() sees SCORE in the next loop and starts them again. If it goes IDLE first, they stay stopped."
        seconds={5 * L}
        marks={[{ at: 1.5 * L, text: 'command runs' }]}
        rows={[
          { name: 'State', bars: ok ? [{ from: 0, to: 1.5 * L, text: 'SCORE' }, { from: 1.5 * L, to: 5 * L, text: 'IDLE', idle: true }] : [{ from: 0, to: 5 * L, text: 'SCORE' }] },
          { name: 'Flywheel', bars: ok ? [{ from: 0, to: 1.5 * L, text: 'running' }, { from: 1.5 * L, to: 5 * L, text: 'stopped', color: GREEN }] : [{ from: 0, to: 1.5 * L, text: 'running' }, { from: 1.5 * L, to: 2 * L, color: GREEN }, { from: 2 * L, to: 5 * L, text: 'running again!', color: ORANGE }] },
        ]}
      />
      <Say>{ok ? 'In IDLE, periodic() leaves the motors alone. So when they stop, they stay stopped.' : 'One loop later, periodic() sees SCORE and sends the goals again. The stop lasted 0.02 s.'}</Say>
    </Frame>
  );
}
