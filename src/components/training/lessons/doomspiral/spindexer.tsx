import type { JSX } from 'react';
import { BLUE, DIM, FUEL, INK, ORANGE, Text } from '../../figure/art';

export type Three = { spindexer: number; kicker: number; feeder: number };
export const OFF: Three = { spindexer: 0, kicker: 0, feeder: 0 };
export const add = (now: Three, v: Three, dt: number): Three => ({ spindexer: now.spindexer + v.spindexer * 14 * dt, kicker: now.kicker + v.kicker * 30 * dt, feeder: now.feeder + v.feeder * 30 * dt });

/**
 * DoomSpiral's spindexer from above, 330 by 176: a turning floor that carries fuel around to two rollers,
 * which push it into the shooter. `turned` is in degrees. `fuel` is angles around the floor.
 */
export function Spindexer({ volts, turned, fuel = 7, names = true }: { volts: Three; turned: Three; fuel?: number; names?: boolean }): JSX.Element {
  const on = (v: number) => (v > 0 ? BLUE : v < 0 ? ORANGE : INK);
  const roller = (x: number, v: number, t: number, name: string) => (
    <g>
      <circle cx={x} cy="88" r="19" fill="#26282c" stroke={on(v)} strokeWidth="3" />
      <path d={`M${x - 12} 88H${x + 12}M${x} 76V100`} transform={`rotate(${t % 360} ${x} 88)`} stroke={on(v)} strokeWidth="2.5" />
      {names && <Text x={x} y={130} text={name} middle color="#fff" />}
      {names && <Text x={x} y={146} text={`${v} V`.replace('-', '−')} middle color={v ? '#86b6ef' : INK} />}
    </g>
  );
  return (
    <g>
      <circle cx="88" cy="88" r="78" fill="#26282c" stroke={on(volts.spindexer)} strokeWidth="3" />
      <g transform={`rotate(${turned.spindexer % 360} 88 88)`}>
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} d="M88 88V16" transform={`rotate(${a} 88 88)`} stroke={DIM} strokeWidth="2" />
        ))}
        {Array.from({ length: fuel }, (_, i) => {
          const a = (i / 7) * Math.PI * 2 + 0.3;
          return <circle key={i} cx={88 + 52 * Math.cos(a)} cy={88 + 52 * Math.sin(a)} r="12" fill={FUEL} stroke="#7a5c08" strokeWidth="1.5" />;
        })}
      </g>
      <circle cx="88" cy="88" r="10" fill="#34373d" stroke={INK} strokeWidth="2" />
      {names && <Text x={88} y={182} text={`spindexer ${volts.spindexer} V`.replace('-', '−')} middle color="#86b6ef" />}
      {roller(206, volts.kicker, turned.kicker, 'kicker')}
      {roller(256, volts.feeder, turned.feeder, 'feeder')}
      <path d="M284 88h32m-9 -7l9 7l-9 7" fill="none" stroke={ORANGE} strokeWidth="3" />
      <Text x={324} y={66} text="shooter" end color={ORANGE} />
    </g>
  );
}
