import type { JSX } from 'react';
import { TooBlurry } from '../horse/50-vision-measurements';

/** Turnover is pickier than most robots: 10° a second. */
export function StandStill(): JSX.Element {
  return <TooBlurry limit={10} />;
}
