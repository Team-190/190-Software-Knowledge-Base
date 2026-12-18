import type { JSX } from 'react';
import { ThreeSpots } from '../horse/46-fixed-shot-bindings';

/** Four spots, and the paddle for each. The whole robot turns to aim. */
export function FourPaddles(): JSX.Element {
  return (
    <ThreeSpots
      cut={0}
      blind
      nose={-90}
      shooter="shooter is on the right"
      spots={{
        LEFT_TRENCH: { x: 4, y: 7.4, button: 'TL', name: 'in the left trench', short: 'L trench' },
        RIGHT_TRENCH: { x: 4, y: 0.65, button: 'TR', name: 'in the right trench', short: 'R trench' },
        HUB: { x: 2.75, y: 4.6, button: 'BL', name: 'against the hub', short: 'Hub' },
        TOWER: { x: 1.75, y: 3.2, button: 'BR', name: 'in front of the tower', short: 'Tower' },
      }}
    />
  );
}
