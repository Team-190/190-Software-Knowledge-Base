import type { JSX } from 'react';
import { Aiming } from '../rebuilt_2026/aiming';
export { StickNumbers } from '../horse/13-default-command';

/** Turnover's turret aims, unless it's locked. Then the robot has to. */
export function WhoAims(): JSX.Element {
  return <Aiming turret={true} />;
}
