import type { JSX } from 'react';
import { ThreeSpots } from '../horse/46-fixed-shot-bindings';

/** Five spots on the field, and the button for each. */
export function FiveSpots(): JSX.Element {
  return (
    <ThreeSpots
      cut={0}
      blind
      nose={0}
      shooter="the turret aims by itself"
      spots={{
        LEFT_TRENCH: { x: 4.6, y: 7.4, button: 'TL', name: 'in the left trench', short: 'L trench' },
        RIGHT_TRENCH: { x: 4.6, y: 0.65, button: 'TR', name: 'in the right trench', short: 'R trench' },
        LEFT_CORNER: { x: 0.6, y: 7.4, button: 'BL', name: 'in the left corner', short: 'L corner' },
        RIGHT_CORNER: { x: 0.6, y: 0.65, button: 'BR', name: 'in the right corner', short: 'R corner' },
        TOWER: { x: 1.75, y: 3.73, button: 'B', name: 'in front of the tower', short: 'Tower' },
      }}
    />
  );
}
