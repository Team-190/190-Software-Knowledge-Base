import type { JSX } from 'react';
import { Aiming } from '../rebuilt_2026/aiming';

/** DoomSpiral has no turret: to aim, the whole robot turns. */
export function WholeRobotAims(): JSX.Element {
  return <Aiming turret={false} />;
}
