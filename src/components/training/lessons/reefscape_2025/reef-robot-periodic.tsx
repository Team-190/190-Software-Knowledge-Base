import type { JSX } from 'react';
import { BLUE, GREEN, ORANGE } from '../../figure/art';
import { LateNews } from '../horse/03-robot-periodic';

/** Everything the commands need has to be ready before they run. The jobs start out in a bad order. */
export function ReadyForCommands(): JSX.Element {
  return (
    <LateNews
      jobs={{ commands: ['Scheduler', 'run the commands'], container: ['Container', 'where are we?'], cameras: ['Virtual parts', 'cameras, lights'], motors: ['Motor signals', 'read every motor'] }}
      news={[
        { name: 'Motor speed', color: ORANGE, side: -14, through: ['motors', 'commands'] },
        { name: 'Position', color: GREEN, side: 0, through: ['container', 'commands'] },
        { name: 'Camera picture', color: BLUE, side: 14, through: ['cameras', 'commands'] },
      ]}
      until="the commands get all of it right away"
    />
  );
}
