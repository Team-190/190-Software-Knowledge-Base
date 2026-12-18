import type { JSX } from 'react';
import { LetGo } from '../rebuilt_2026/letgo';

/** The drive checks the trigger every loop. The shooter was told once. */
export function TwoKindsOfStop(): JSX.Element {
  return (
    <LetGo
      button="rightTrigger"
      name="right trigger"
      jobs={[
        { name: 'Drive', held: 'turns to the hub', after: 'the stick turns it', itself: true },
        { name: 'Hood and flywheel', held: 'ready to score', after: 'put away' },
        { name: 'Spindexer', held: 'feeds when ready', after: 'stopped' },
      ]}
      good="The drive let go by itself, and the release command stopped the rest."
    />
  );
}
