import type { JSX } from 'react';
import { SameShapePlugs } from '../rebuilt_2026/lights';

/** DoomSpiral's LEDs show spitting, but not slow collecting. */
export function IntakeLights(): JSX.Element {
  return <SameShapePlugs missing="slow" />;
}
