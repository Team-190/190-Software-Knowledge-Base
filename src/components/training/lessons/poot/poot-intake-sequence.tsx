import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import { Timeline } from '../timeline';

/** A step that waits for "never" only ends when the whole command is cancelled. Nothing after it runs. */
export function WaitsForNever(): JSX.Element {
  const [release, setRelease] = useState(2);
  return (
    <Frame>
      <Timeline
        aria-label="The driver intake command while the trigger is held. Forgetting algae takes no time. Going to GROUND_INTAKE waits until never, so it lasts until the trigger is let go. The HANDOFF step after it never starts."
        seconds={4}
        marks={[{ at: release, text: 'let go' }]}
        rows={[
          { name: 'Trigger', bars: [{ from: 0, to: release, text: 'held', color: BLUE }] },
          { name: 'Forget algae', bars: [{ from: 0, to: 0.05, color: GREEN }] },
          { name: 'GROUND_INTAKE, until never', bars: [{ from: 0.05, to: release, text: 'waiting', color: GREEN }] },
          { name: 'HANDOFF, until never', bars: [{ from: release, to: 4, text: 'never starts', color: DIM, idle: true }] },
        ]}
      />
      <Slide name="Let go at" min={0.5} max={3.5} step={0.25} value={release} set={setRelease} says={`${release} s`} />
      <Say>Letting go cancels the whole command while it’s still waiting in the second step. The release binding does the handoff instead, in a later lesson.</Say>
    </Frame>
  );
}
