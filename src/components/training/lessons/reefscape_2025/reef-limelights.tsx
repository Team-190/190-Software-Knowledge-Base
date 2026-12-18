import type { JSX } from 'react';
import { WhoSeesWhat } from './cameras';

/** Redundancy's and StackUp's three Limelights all look backward. */
export function ThreeLimelights(): JSX.Element {
  return (
    <WhoSeesWhat
      cameras={[
        { x: -0.21, y: 0, way: 180, name: 'Back' },
        { x: -0.2, y: -0.28, way: 225, name: 'Back right' },
        { x: -0.2, y: 0.28, way: -225, name: 'Back left' },
      ]}
    />
  );
}
