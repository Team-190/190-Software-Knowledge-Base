import type { JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';

export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
/** The same direction, from −180 to 180. */
export const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
export const show = (d: number) => `${Math.round(d)}°`.replace('-', '−');
/** How far Turnover's turret can turn, in degrees. */
export const MAX = 615;

/** The turret from above, on its robot. `angle` is the way it points on the page. */
export function Turret({ x, y, heading, angle, good, size = 30, offset = 0 }: { x: number; y: number; heading: number; angle: number; good?: boolean; size?: number; /** How far right of the middle it sits. */ offset?: number }): JSX.Element {
  const [tx, ty] = [x + offset * Math.sin(rad(heading)), y + offset * Math.cos(rad(heading))];
  const color = good ? GREEN : ORANGE;
  return (
    <g>
      <RobotTop x={x} y={y} heading={heading} size={size} />
      <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${(-angle).toFixed(1)})`}>
        <rect x="0" y="-4.5" width={size * 0.95} height="9" rx="3" fill="#26282c" stroke={color} strokeWidth="2.5" />
        <circle r={size * 0.42} fill="#26282c" stroke={color} strokeWidth="3" />
      </g>
    </g>
  );
}

const X = (a: number) => 14 + (a / MAX) * 302;
/** Every angle the turret can be at, as one long line from 0 to 615. */
export function AngleLine({ y, now, marks, pick, middle }: { y: number; now: number; /** Angles that all point the same way. */ marks: number[]; pick?: number; middle?: boolean }): JSX.Element {
  return (
    <g>
      <path d={`M${X(0)} ${y}H${X(MAX)}`} stroke={DIM} strokeWidth="6" strokeLinecap="round" />
      <path d={`M${X(0)} ${y - 13}V${y + 13}M${X(MAX)} ${y - 13}V${y + 13}`} stroke={INK} strokeWidth="3" strokeLinecap="round" />
      {middle && <path d={`M${X(MAX / 2)} ${y - 15}V${y + 15}`} stroke={INK} strokeDasharray="3 3" />}
      <Text x={X(0) - 6} y={y + 30} text="0°" />
      <Text x={X(MAX) + 6} y={y + 30} text="615°" end />
      {middle && <Text x={X(MAX / 2)} y={y + 30} text="middle" middle />}
      {marks
        .filter((a) => a >= 0 && a <= MAX)
        .map((a) => (
          <g key={Math.round(a)}>
            <circle cx={X(a)} cy={y} r={a === pick ? 8 : 5} fill={a === pick ? GREEN : '#26282c'} stroke={GREEN} strokeWidth="2.5" />
            <Text x={X(a)} y={y - 15} text={show(a)} middle bold={a === pick} color="#9be3c0" />
          </g>
        ))}
      <path d={`M${X(now)} ${y + 9}l-7 12h14Z`} fill={BLUE} stroke="#fff" strokeWidth="1.5" />
    </g>
  );
}
export const lineX = X;
