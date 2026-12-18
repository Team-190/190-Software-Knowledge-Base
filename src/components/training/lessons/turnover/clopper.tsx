import type { JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, INK, ORANGE, Text } from '../../figure/art';
import { Bar } from '../horse/intake';

export type Volts = { floor: number; top: number; bottom: number; side: number };
export const STOPPED: Volts = { floor: 0, top: 0, bottom: 0, side: 0 };
/** How far each roller has turned. */
export type Turned = Volts;
/**
 * Adds `dt` seconds of turning. Forward: the floor rolls up, the wall rolls right toward the gap,
 * and the tunnel rolls left to the shooter.
 */
export const turn = (now: Turned, v: Volts, dt: number): Turned => ({
  floor: now.floor - v.floor * 5 * dt,
  top: now.top - v.top * 5 * dt,
  bottom: now.bottom - v.bottom * 5 * dt,
  side: now.side + v.side * 5 * dt,
});

/** A roller running left-right, with stripes that move right as `turned` grows. */
function Roll({ x, y, w, h = 14, turned, on, id }: { x: number; y: number; w: number; h?: number; turned: number; on: boolean; id: string }): JSX.Element {
  const shift = ((turned % 14) + 14) % 14;
  const count = Math.ceil(w / 14) + 2;
  return (
    <g>
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height={h} rx="5" />
      </clipPath>
      <rect x={x} y={y} width={w} height={h} rx="5" fill="#26282c" stroke={on ? BLUE : INK} strokeWidth="2.5" />
      <g clipPath={`url(#${id})`} stroke={on ? BLUE : DIM} strokeWidth="2">
        {Array.from({ length: count }, (_, i) => (
          <path key={i} d={`M${x - 14 + i * 14 + shift} ${y}v${h}`} />
        ))}
      </g>
    </g>
  );
}

/**
 * Turnover's hopper from above, 330 by 196. Fuel rolls up the floor, right along the wall, through
 * the gap on the right, and left down the tunnel to the shooter.
 */
export function Hopper({ id, volts, turned, names = true, fuel = [], mark }: { id: string; volts: Volts; turned: Turned; names?: boolean; fuel?: [number, number][]; /** Highlights one roller label. */ mark?: keyof Volts }): JSX.Element {
  const name = (x: number, y: number, text: string, k: keyof Volts, end?: boolean) => names && <Text x={x} y={y} text={text} end={end} bold={mark === k} color={mark === k ? '#fff' : INK} />;
  return (
    <g>
      <path d="M90 190V58H184M90 6H228V190" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M90 6V58" stroke={ORANGE} strokeWidth="3" strokeDasharray="5 5" />
      <Roll id={`${id}t`} x={96} y={10} w={126} turned={turned.top} on={volts.top !== 0} />
      <Roll id={`${id}b`} x={96} y={38} w={126} turned={turned.bottom} on={volts.bottom !== 0} />
      <Roll id={`${id}w`} x={96} y={63} w={86} turned={turned.side} on={volts.side !== 0} />
      {[88, 114, 140, 166].map((y, i) => (
        <Bar key={y} id={`${id}f${i}`} x={104} y={y} w={112} turned={turned.floor} on={volts.floor !== 0} />
      ))}
      {fuel.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="8.5" fill={FUEL} stroke="#7a5c08" strokeWidth="1.5" />
      ))}
      {name(236, 21, 'tunnel, top', 'top')}
      {name(236, 49, 'tunnel, bottom', 'bottom')}
      {name(84, 74, 'wall', 'side', true)}
      {name(84, 140, 'floor', 'floor', true)}
      {names && <Text x={206} y={69} text="gap" middle color={DIM} />}
      {names && (
        <g>
          <Text x={84} y={22} text="to the shooter" end color={ORANGE} />
          <Arrow from={[84, 38]} to={[50, 38]} color={ORANGE} />
        </g>
      )}
    </g>
  );
}
