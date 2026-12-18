import type { JSX } from 'react';
import { TwoCameras } from '../horse/49-vision-wiring';

const CAMERAS = {
  intake: { x: -0.18, y: 0.17, way: 0, name: 'Intake' },
  left: { x: -0.25, y: 0.305, way: 134, name: 'Left' },
  right: { x: -0.2, y: -0.326, way: 208, name: 'Right' },
};
/** Turnover's three cameras, which can be plugged in one at a time. */
export function ThreeCameras(): JSX.Element {
  return <TwoCameras cameras={CAMERAS} />;
}
