import type { JSX } from 'react';
import { FirstOneWins } from '../horse/14-drive-overrides';

/** Turnover's overrides when its turret is locked: the robot aims whenever the shoot button is *up*. */
export function WhoTurns(): JSX.Element {
  return (
    <FirstOneWins
      title="Turret locked. Who turns the robot? From the top:"
      list={[
        { name: 'Aim at the target', when: 'right bumper', speed: -2.4, up: true },
        { name: 'Straighten out', when: 'left trigger', speed: 0.8 },
      ]}
    />
  );
}
