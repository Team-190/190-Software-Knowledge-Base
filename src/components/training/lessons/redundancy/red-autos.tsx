import type { JSX } from 'react';
import { AutoMenu } from '../reefscape_2025/chooser';
import { RED_A_LEFT } from '../reefscape_2025/paths25';

/** Redundancy's auto menu, and the four paths of the auto being added. */
export function RedundancyMenu(): JSX.Element {
  return <AutoMenu robot="Redundancy" entry="4 Piece Left" others={['4 Piece Right', '3 Piece Left', '2 Piece Left', '1 Piece Center']} paths={RED_A_LEFT} />;
}
