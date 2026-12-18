import type { CSSProperties, JSX, ReactNode } from 'react';
import { BLUE, DIM, INK } from '../../figure/art';

/** Every button on the controller, where it is on the drawing, and what's written on it. */
const KEYS = {
  leftTrigger: [66, 12, 'LT'],
  leftBumper: [66, 34, 'LB'],
  rightTrigger: [264, 12, 'RT'],
  rightBumper: [264, 34, 'RB'],
  leftStick: [84, 78, ''],
  rightStick: [204, 112, ''],
  back: [142, 72, ''],
  start: [188, 72, ''],
  up: [126, 99, ''],
  down: [126, 125, ''],
  left: [113, 112, ''],
  right: [139, 112, ''],
  Y: [246, 59, 'Y'],
  A: [246, 97, 'A'],
  X: [227, 78, 'X'],
  B: [265, 78, 'B'],
} as const;
export type Key = keyof typeof KEYS;

/** The driver's controller, 330 wide and 150 tall, with some of its buttons lit. */
export function Pad({ lit }: { lit: Key[] }): JSX.Element {
  return (
    <g>
      <path d="M62 46H268C296 46 312 92 316 126 319 152 290 156 276 138 268 127 262 132 250 132H80C68 132 62 127 54 138 40 156 11 152 14 126 18 92 34 46 62 46Z" transform="translate(0 -2)" fill="#2b2d31" stroke={DIM} strokeWidth="2" />
      {(Object.keys(KEYS) as Key[]).map((k) => {
        const [x, y, name] = KEYS[k];
        const on = lit.includes(k);
        const look = { fill: on ? '#1c5cab' : '#3b3e45', stroke: on ? '#fff' : DIM, strokeWidth: on ? 2.5 : 1.5 };
        return (
          <g key={k}>
            {/Bumper|Trigger/.test(k) ? <rect x={x - 34} y={y - 9} width="68" height="18" rx="7" {...look} /> : /Stick/.test(k) ? <circle cx={x} cy={y} r="17" {...look} /> : /^(up|down|left|right)$/.test(k) ? <rect x={x - 6.5} y={y - 6.5} width="13" height="13" {...look} /> : <circle cx={x} cy={y} r={name ? 10 : 6} {...look} />}
            {name && (
              <text x={x} y={y + 4.3} textAnchor="middle" fontSize="12" fontWeight="700" fill={on ? '#fff' : INK}>
                {name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** A button that's on only while it's held, with a mouse, a finger, or the space bar. */
export function Hold({ children, on, set, style, label }: { children: ReactNode; on: boolean; set: (on: boolean) => void; style?: CSSProperties; label?: string }): JSX.Element {
  const key = (e: { key: string }) => e.key === ' ' || e.key === 'Enter';
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', ...style, ...(on && { background: BLUE }) }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onKeyDown={(e) => {
        if (!key(e)) return;
        e.preventDefault();
        if (!e.repeat) set(true);
      }}
      onKeyUp={(e) => key(e) && set(false)}
      onBlur={() => on && set(false)}
    >
      {children}
    </button>
  );
}
