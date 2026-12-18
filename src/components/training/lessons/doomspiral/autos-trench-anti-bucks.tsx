import type { JSX } from 'react';
import { DOOMSPIRAL } from '../rebuilt_2026/routes';
import { SideBySide } from '../rebuilt_2026/trip';

/** The same steps on a different route. */
export function TwoRoutes(): JSX.Element {
  return (
    <SideBySide
      a={DOOMSPIRAL.V1_SIMPLE}
      b={DOOMSPIRAL.ANTI_BUCKS}
      names={['Simple', 'Anti Bucks']}
      label="The simple trench route and the anti bucks route on the blue half of the field, driven at the same time."
      start="Both start in the same place. Press play, and watch where they collect."
      end="Both end in front of the hub, ready to score. Only the part in between is different, and so is your code."
    />
  );
}
