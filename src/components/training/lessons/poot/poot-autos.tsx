import type { JSX } from 'react';
import { AutoMenu } from '../reefscape_2025/chooser';
import { POOT_E_RIGHT } from '../reefscape_2025/paths25';

/** Poot's auto menu, and the four paths of the auto being added. */
export function PootMenu(): JSX.Element {
  return <AutoMenu robot="Poot" entry="4 Piece Right Early Madtown" others={['4 Piece right', '4 Piece Left', '3 Piece Close', 'Algae']} paths={POOT_E_RIGHT} />;
}
