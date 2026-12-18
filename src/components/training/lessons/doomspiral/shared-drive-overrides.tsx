import type { JSX } from 'react';
import { FirstOneWins } from '../horse/14-drive-overrides';

/** DoomSpiral's slow button (X) also straightens out, so slow mode never gets to change the turning. */
export function WhoTurns(): JSX.Element {
  return (
    <FirstOneWins
      slowable={false}
      list={[
        { name: 'Aim at the hub', when: 'right trigger', speed: -2.4 },
        { name: 'Straighten out', when: 'LT or X', button: 'left trigger or X', speed: 0.8 },
      ]}
    />
  );
}
