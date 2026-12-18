import type { JSX } from 'react';
import { TwoCameras } from '../horse/49-vision-wiring';

const CAMERAS = {
  shooter: { x: -0.055, y: 0.054, way: -90, name: 'Shooter camera' },
  climber: { x: -0.06, y: 0.399, way: 90, name: 'Climber camera' },
};
/** DoomSpiral's two cameras look out of its two sides. */
export function BothSides(): JSX.Element {
  return <TwoCameras cameras={CAMERAS} />;
}
