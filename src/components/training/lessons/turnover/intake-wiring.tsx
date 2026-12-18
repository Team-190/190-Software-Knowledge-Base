import type { JSX } from 'react';
import { SameShapePlugs } from '../rebuilt_2026/lights';

/** Turnover's LEDs show slow collecting, but not spitting. */
export function IntakeLights(): JSX.Element {
  return <SameShapePlugs missing="spitting" />;
}
