import type { JSX } from 'react';
import { DOOMSPIRAL } from '../rebuilt_2026/routes';
import { Trip } from '../rebuilt_2026/trip';

export { PathTuner } from '../horse/51-auto-backup-shoot';

/** Every step of the depot auto, on its real route. */
export function ThereAndBack(): JSX.Element {
  return (
    <Trip
      label="DoomSpiral's depot auto on the blue half of the field. It drives through the depot collecting fuel, stops to score, then drives off along a second route."
      steps={[
        { name: 'Set up', long: 0.6, say: 'Tell the code where it starts, and put the intake out with its rollers on.' },
        { name: 'Path 1', route: DOOMSPIRAL.DEPOT_1, say: 'Through the depot, picking up fuel.' },
        { name: 'Correct', long: 0.5, say: 'If the robot isn’t close to where the path ends, get closer. Then stop.' },
        { name: 'Score', long: 9, shoots: true, say: 'Three things together: aim at the hub, score, and shake the intake. At most 9 seconds.' },
        { name: 'Path 2', route: DOOMSPIRAL.DEPOT_2, say: 'Set the intake up again, stop the shooter, and go.' },
      ]}
    />
  );
}
