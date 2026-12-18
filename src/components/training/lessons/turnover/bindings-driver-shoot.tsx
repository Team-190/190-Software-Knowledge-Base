import type { JSX } from 'react';
import { LetGo } from '../rebuilt_2026/letgo';

/** Ending the shooting command doesn't stop what it started. */
export function StillShooting(): JSX.Element {
  return (
    <LetGo
      button="rightBumper"
      name="right bumper"
      jobs={[
        { name: 'Turret, hood, wheel', held: 'SCORE, or FEED', after: 'STOW' },
        { name: 'Floor and tunnel', held: 'feeding when ready', after: 'stopped' },
        { name: 'Shot calculator', held: 'smoothing its aim', after: 'forgot the old shot' },
      ]}
      good="Letting go ran a second command, and that one put everything away."
    />
  );
}
