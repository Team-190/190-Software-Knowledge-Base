import type { JSX } from 'react';
import { TurnTheRobot } from '../rebuilt_2026/face';

/** The turret is stuck at some angle, so the robot turns instead. */
export function StuckTurret(): JSX.Element {
  return <TurnTheRobot turret />;
}
