import type { JSX } from 'react';
import { DOOMSPIRAL } from '../rebuilt_2026/routes';
import { SideBySide } from '../rebuilt_2026/trip';

/** Going farther across the middle finds more fuel, and costs time to shoot it. */
export function FartherAcross(): JSX.Element {
  return (
    <SideBySide
      a={DOOMSPIRAL.ANTI_BUCKS}
      b={DOOMSPIRAL.ANTI_BUCKS_CROSSES}
      names={['Anti Bucks', 'Crosses']}
      label="The anti bucks route and its crosses version on the blue half of the field, driven at the same time."
      start="Press play. Which one goes farther down the middle line?"
      end="The second one passes more fuel, but it gets back later, so there’s less time to score. Auto is only 20 seconds."
    />
  );
}
