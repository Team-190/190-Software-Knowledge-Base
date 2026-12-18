import { useEffect, useRef, type JSX, type ReactNode } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import s from '../lessons.module.css';

/** The 2025 field, in meters: x away from the blue wall, y to the blue drivers' left. */
export const LONG = 17.55;
export const WIDE = 8.05;
export const REEF: Point = { x: 4.489, y: 4.026 };
export const FACE = 0.832; // from the reef's middle to a face
export const RED = '#e5534b';
export const rad = (d: number) => (d * Math.PI) / 180;
/** Which way each face looks, in the robot code's order: starting at the drivers, then clockwise. */
export const FACES = [180, 120, 60, 0, -60, -120];
export const TAGS = { blue: [18, 19, 20, 21, 22, 17], red: [7, 6, 11, 10, 9, 8] };
/** The same spot for the other alliance: the field is turned half way around. */
export const flip = (p: Point): Point => ({ x: LONG - p.x, y: WIDE - p.y });
export const faceAt = (i: number, out = FACE): Point => ({ x: REEF.x + out * Math.cos(rad(FACES[i])), y: REEF.y + out * Math.sin(rad(FACES[i])) });

/** A reef from above, on any map. `k` is drawing units per meter. */
export function Reef({ x, y, k, color = BLUE, lit, turned }: { x: number; y: number; k: number; color?: string; /** The face to light up. */ lit?: number; turned?: boolean }): JSX.Element {
  const R = (FACE / Math.cos(rad(30))) * k;
  const at = (d: number, r = R) => `${(x + r * Math.cos(rad(d + (turned ? 180 : 0)))).toFixed(1)} ${(y - r * Math.sin(rad(d + (turned ? 180 : 0)))).toFixed(1)}`;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d={`M${[30, 90, 150, 210, 270, 330].map((d) => at(d)).join('L')}Z`} fill="#34373d" stroke={color} strokeWidth="2" />
      {lit !== undefined && <path d={`M${at(FACES[lit] - 30)}L${at(FACES[lit] + 30)}`} stroke="#fff" strokeWidth="5" />}
    </g>
  );
}

/** Part of the field from above, with a robot to drag or move with the arrow keys. */
export function Map25({ robot, set, says, label, from = 0, to = LONG, heading = 0, high = 24, children, over }: { robot: Point; set: (p: Point) => void; /** Where the robot is, in words. */ says: string; label: string; /** How much of the field to show, in meters along x. */ from?: number; to?: number; heading?: number; /** Room for text above the field. */ high?: number; /** Under the robot. */ children?: (at: { X: (x: number) => number; Y: (y: number) => number; k: number }) => ReactNode; over?: ReactNode }): JSX.Element {
  const art = useRef<SVGSVGElement>(null);
  const handle = useRef<SVGGElement>(null);
  const k = 322 / (to - from);
  const X = (x: number) => 4 + (x - from) * k;
  const Y = (y: number) => high + (WIDE - y) * k;
  // Dragging the robot shouldn't scroll the page, and drawings ignore touch-action.
  useEffect(() => {
    const stay = (e: Event) => e.preventDefault();
    const g = handle.current!;
    g.addEventListener('touchstart', stay, { passive: false });
    return () => g.removeEventListener('touchstart', stay);
  }, []);
  const put = (p: Point) => set({ x: Math.max(from + 0.45, Math.min(to - 0.45, p.x)), y: Math.max(0.45, Math.min(WIDE - 0.45, p.y)) });
  const move = (e: { clientX: number; clientY: number }) => {
    const r = art.current!.getBoundingClientRect();
    const z = 330 / r.width;
    put({ x: from + ((e.clientX - r.left) * z - 4) / k, y: WIDE - ((e.clientY - r.top) * z - high) / k });
  };
  const size = 0.43 * k;
  return (
    <svg ref={art} viewBox={`0 0 330 ${high + WIDE * k + 22}`} className={s.art} role="img" aria-label={label}>
      <rect x={X(from)} y={Y(WIDE)} width={(to - from) * k} height={WIDE * k} rx="3" fill="#26282c" stroke={DIM} strokeWidth="2" />
      {from === 0 && <path d={`M${X(0)} ${Y(WIDE)}V${Y(0)}`} stroke={BLUE} strokeWidth="5" />}
      {to === LONG && <path d={`M${X(LONG)} ${Y(WIDE)}V${Y(0)}`} stroke={RED} strokeWidth="5" />}
      {from < LONG / 2 && to > LONG / 2 && <path d={`M${X(LONG / 2)} ${Y(WIDE)}V${Y(0)}`} stroke={DIM} />}
      <clipPath id={`map25-${from}-${to}`}>
        <rect x={X(from)} y={Y(WIDE)} width={(to - from) * k} height={WIDE * k} />
      </clipPath>
      <g clipPath={`url(#map25-${from}-${to})`}>{children?.({ X, Y, k })}</g>
      <g
        ref={handle}
        className={s.handle}
        tabIndex={0}
        role="slider"
        aria-label="Robot"
        aria-valuenow={Number(robot.x.toFixed(1))}
        aria-valuetext={says}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
        onKeyDown={(e) => {
          const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key];
          if (!by) return;
          e.preventDefault();
          put({ x: robot.x + by[0], y: robot.y + by[1] });
        }}
      >
        <circle cx={X(robot.x)} cy={Y(robot.y)} r="24" fill="transparent" />
        <g transform={`translate(${X(robot.x).toFixed(1)} ${Y(robot.y).toFixed(1)}) rotate(${(-heading).toFixed(1)})`}>
          <rect x={-size} y={-size} width={size * 2} height={size * 2} rx="3" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
          <path d={`M${size * 0.3} ${-size * 0.5}L${size * 0.75} 0L${size * 0.3} ${size * 0.5}`} fill="none" stroke={INK} strokeWidth="2" />
        </g>
      </g>
      {over}
      <Text x={165} y={high + WIDE * k + 17} text="Drag the robot" middle />
    </svg>
  );
}

/** AprilTags on the blue half the drawings use: where, and which way they face. */
export const BLUE_TAGS: { id: number; x: number; y: number; way: number }[] = [
  { id: 12, x: 0.851, y: 0.655, way: 54 },
  { id: 13, x: 0.851, y: 7.396, way: -54 },
  { id: 16, x: 5.988, y: 0, way: 90 },
  { id: 14, x: 8.272, y: 6.137, way: 180 },
  { id: 15, x: 8.272, y: 1.915, way: 180 },
  ...FACES.map((way, i) => ({ id: TAGS.blue[i], ...faceAt(i), way })),
];

/** The blue half of the field, not to drag. */
export function Half25({ label, children, high = 22, to = 9 }: { label: string; children: (at: { X: (x: number) => number; Y: (y: number) => number; k: number }) => ReactNode; high?: number; to?: number }): JSX.Element {
  const k = 322 / to;
  const X = (x: number) => 4 + x * k;
  const Y = (y: number) => high + (WIDE - y) * k;
  return (
    <svg viewBox={`0 0 330 ${high + WIDE * k + 6}`} className={s.art} role="img" aria-label={label}>
      <rect x={X(0)} y={Y(WIDE)} width={to * k} height={WIDE * k} rx="3" fill="#26282c" stroke={DIM} strokeWidth="2" />
      <path d={`M${X(0)} ${Y(WIDE)}V${Y(0)}`} stroke={BLUE} strokeWidth="5" />
      <Reef x={X(REEF.x)} y={Y(REEF.y)} k={k} />
      {children({ X, Y, k })}
    </svg>
  );
}
