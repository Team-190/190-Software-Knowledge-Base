import type { JSX } from 'react';
import { BLUE, DIM, INK, Spin, type Turning, Text } from '../../figure/art';

/** How far Horse's intake slides out, in meters, and how many drawing units that is here. */
export const OUT = 0.3;
const REACH = 120;
export const ALONG = REACH / OUT;
/** Where the roller is when the intake is all the way in. */
export const HOME = 172;

/**
 * Horse's intake from the side, `out` meters out of the robot. The floor is at y = 80. `spin` grows as fuel comes
 * in: that's counterclockwise here, so the bottom of the roller, which touches the fuel, moves toward the robot.
 */
export function IntakeSide({ out, rollers = 'off', spin = 0 }: { out: number; rollers?: Turning; spin?: number }): JSX.Element {
  const x = HOME - out * ALONG;
  const on = rollers !== 'off';
  return (
    <g fill="none" strokeLinecap="round">
      <path d="M0 80H330" stroke={DIM} strokeWidth="1.5" />
      <path d={`M${x} 46H${x + 148}`} stroke={INK} strokeWidth="7" />
      <path d={`M${x} 46H${x + 148}`} stroke="#26282c" strokeWidth="2.5" />
      <g fill="#34373d" stroke={INK} strokeWidth="2">
        <rect x="196" y="36" width="128" height="30" rx="4" />
        <circle cx="222" cy="70" r="10" />
        <circle cx="298" cy="70" r="10" />
      </g>
      <g transform={`translate(${x} 50) rotate(${-spin})`}>
        <circle r="13" fill="#26282c" stroke={on ? BLUE : INK} strokeWidth="3" />
        <path d="M-8 0H8M0 -8V8" stroke={on ? BLUE : INK} strokeWidth="1.5" />
      </g>
      {on && <Spin x={x} y={50} r={21} back={rollers === 'in'} color={BLUE} />}
    </g>
  );
}

/** A roller seen from above, with stripes that run toward the robot (down) as `turned` grows. */
export function Bar({ x, y, w, turned = 0, on, id }: { x: number; y: number; w: number; turned?: number; on?: boolean; id: string }): JSX.Element {
  const shift = ((turned % 12) + 12) % 12;
  return (
    <g>
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height="20" rx="5" />
      </clipPath>
      <rect x={x} y={y} width={w} height="20" rx="5" fill="#26282c" stroke={on ? BLUE : INK} strokeWidth="2.5" />
      <g clipPath={`url(#${id})`} stroke={on ? BLUE : DIM} strokeWidth="2">
        {[-1, 0, 1].map((i) => (
          <path key={i} d={`M${x} ${y + i * 12 + shift}H${x + w}`} />
        ))}
      </g>
    </g>
  );
}

/** A motor on the end of a roller. */
export function Motor({ x, y, name, color = BLUE }: { x: number; y: number; name?: string; color?: string }): JSX.Element {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-13" y="-13" width="26" height="26" rx="4" fill="#34373d" stroke={color} strokeWidth="2.5" />
      {name && <Text x={0} y={5} text={name} middle bold />}
    </g>
  );
}

/** Moves `from` toward `to` by at most `by`. */
export const toward = (from: number, to: number, by: number) => (Math.abs(to - from) <= by ? to : from + Math.sign(to - from) * by);
