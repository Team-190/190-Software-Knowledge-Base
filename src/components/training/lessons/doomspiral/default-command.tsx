import type { JSX } from 'react';
import { Aiming } from '../rebuilt_2026/aiming';
export { StickNumbers } from '../horse/13-default-command';

/** DoomSpiral has no turret: to aim, the whole robot turns. */
export function WholeRobotAims(): JSX.Element {
  return <Aiming turret={false} />;
}
