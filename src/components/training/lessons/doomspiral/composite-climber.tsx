import { useState, type JSX } from 'react';
import { GREEN } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

/** `deployClimber` waits for `stow()` first; `unClimbPostAuto` starts both together. */
export function DeployOrUnclimb(): JSX.Element {
  const [cmd, setCmd] = useState<'deploy' | 'unclimb'>('deploy');
  const deploy = cmd === 'deploy';
  return (
    <Frame>
      <Choice<'deploy' | 'unclimb'>
        label="Command"
        options={[['deploy', 'deployClimber'], ['unclimb', 'unClimbPostAuto']]}
        value={cmd}
        set={setCmd}
      />
      <Timeline
        aria-label={
          deploy
            ? 'Timeline for deployClimber: intake stows first, then stopping collection and raising the climber to L1 run in parallel.'
            : 'Timeline for unClimbPostAuto: stowing the intake and moving the climber to UNCLIMB run in parallel from the start.'
        }
        seconds={2.6}
        start="Start"
        marks={deploy ? [{ at: 1, text: 'stowed', color: GREEN }] : []}
        rows={
          deploy
            ? [
                { name: 'Intake', bars: [{ from: 0, to: 1, text: 'stow' }, { from: 1, to: 2.6, text: 'stop collecting' }] },
                { name: 'Climber', bars: [{ from: 0, to: 1, text: 'waiting', idle: true }, { from: 1, to: 2.6, text: 'to L1 (slot ZERO)', color: GREEN }] },
              ]
            : [
                { name: 'Intake', bars: [{ from: 0, to: 1.2, text: 'stow' }] },
                { name: 'Climber', bars: [{ from: 0, to: 2.6, text: 'to UNCLIMB', color: GREEN }] },
              ]
        }
      />
      <Say>
        {deploy
          ? 'In sequence: the climber waits until stow() finishes, then runs alongside stopCollect().'
          : 'In parallel: both start at the same time.'}
      </Say>
    </Frame>
  );
}
