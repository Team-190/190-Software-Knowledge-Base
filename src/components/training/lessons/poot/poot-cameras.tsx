import type { JSX } from 'react';
import { WhoSeesWhat } from '../reefscape_2025/cameras';

/** Poot's four cameras sit at its corners, each looking out at an angle. */
export function FourCorners(): JSX.Element {
  return (
    <WhoSeesWhat
      reef
      cameras={[
        { x: -0.28, y: -0.3, way: -65, name: 'Back right' },
        { x: 0.28, y: 0.3, way: 115, name: 'Front left' },
        { x: -0.28, y: 0.3, way: 65, name: 'Back left' },
        { x: 0.28, y: -0.3, way: -115, name: 'Front right' },
      ]}
    />
  );
}
