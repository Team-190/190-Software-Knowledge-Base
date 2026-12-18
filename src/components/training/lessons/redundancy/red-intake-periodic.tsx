import type { JSX } from 'react';
import { BLUE, ORANGE } from '../../figure/art';
import { LateNews } from '../horse/03-robot-periodic';

/** The components send their goals to the motors in their own periodic. Set the goals first. */
export function GoalsFirst(): JSX.Element {
  return (
    <LateNews
      jobs={{ extension: ['Slide part', 'its periodic'], slide: ['Slide goal', 'set it'], roller: ['Roller part', 'its periodic'], volts: ['Roller volts', 'set them'] }}
      news={[
        { name: 'New slide goal', color: BLUE, side: -9, through: ['slide', 'extension'] },
        { name: 'New roller voltage', color: ORANGE, side: 9, through: ['volts', 'roller'] },
      ]}
      until="both motors get the new goals in the same loop"
    />
  );
}
