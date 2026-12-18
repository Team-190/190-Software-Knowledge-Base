import type { JSX } from 'react';
import { EitherSide } from '../reefscape_2025/reef-elevator-at-goal';

/** The team's arm check subtracted without an absolute value, so the arm counted as there whenever it was below. */
export function BelowCounts(): JSX.Element {
  return <EitherSide thing="arm" below unit="°" per={100} />;
}
