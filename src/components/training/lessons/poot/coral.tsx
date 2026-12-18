import type { JSX } from 'react';
import { FUEL, GREEN, INK } from '../../figure/art';

/** The intake's mouth from above, with a CANrange on each side and a coral sliding in. `deep` is 0 outside to 1 all the way in; `slant` tips it. */
export function Mouth({ deep, slant = 0, left, right }: { deep: number; slant?: number; left: boolean; right: boolean }): JSX.Element {
  const y = 70 + (0.6 - deep) * 80;
  return (
    <g>
      <path d="M90 30V160M240 30V160" stroke="#6d7178" strokeWidth="6" strokeLinecap="round" />
      <rect x="104" y="28" width="122" height="10" rx="3" fill="#34373d" />
      <g transform={`rotate(${slant} 165 ${y})`}>
        <rect x="105" y={y - 14} width="120" height="28" rx="14" fill="#f2f2f2" stroke={FUEL} strokeWidth="1.5" />
      </g>
      {[[96, left], [234, right]].map(([x, on]) => (
        <g key={x as number}>
          <rect x={(x as number) - 8} y="58" width="16" height="16" rx="3" fill={on ? GREEN : '#34373d'} stroke={INK} strokeWidth="1.5" />
        </g>
      ))}
    </g>
  );
}
