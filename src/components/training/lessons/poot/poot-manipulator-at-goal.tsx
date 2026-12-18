import type { JSX } from 'react';
import { NeverCrosses } from './poot-intake-at-goal';

/** Poot's arm goes all the way around, so plain subtraction fails at ±180°. */
export function AcrossTheLine(): JSX.Element {
  return <NeverCrosses only />;
}
