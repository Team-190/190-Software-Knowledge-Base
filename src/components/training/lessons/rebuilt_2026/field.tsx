import { useEffect, useRef, type JSX, type ReactNode } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { FIELD, inField, type Point } from '../../model/field';
import s from '../lessons.module.css';

export const M = 19.4; // drawing units per meter
export const HUB: Point = { x: 4.62, y: FIELD.y / 2 };
export const RED = '#e5534b';
const TOP = 24;
export const X = (x: number) => 4.6 + x * M;
export const Y = (y: number) => TOP + (FIELD.y - y) * M;
/** The same spot for the red alliance: the field is turned half way around. */
export const flip = (p: Point): Point => ({ x: FIELD.x - p.x, y: FIELD.y - p.y });

/** A rectangle in meters, from its middle. */
export function Zone({ x, y, w, h, color = BLUE, lit }: { x: number; y: number; w: number; h: number; color?: string; lit?: boolean }): JSX.Element {
  return <rect x={X(x - w / 2)} y={Y(y + h / 2)} width={w * M} height={h * M} fill={color} fillOpacity={lit ? 0.4 : 0.14} stroke={color} strokeWidth={lit ? 2.5 : 1} strokeDasharray={lit ? undefined : '4 3'} />;
}

/** The whole 2026 field, with a robot to drag or move with the arrow keys. */
export function WholeField({ robot, set, says, label, children, over, high = 204 }: { robot: Point; set: (p: Point) => void; /** Where the robot is, in words. */ says: string; label: string; /** Under the robot. */ children?: ReactNode; /** Over the robot. */ over?: ReactNode; high?: number }): JSX.Element {
  const art = useRef<SVGSVGElement>(null);
  const handle = useRef<SVGGElement>(null);
  // Dragging the robot shouldn't scroll the page, and drawings ignore touch-action.
  useEffect(() => {
    const stay = (e: Event) => e.preventDefault();
    const g = handle.current!;
    g.addEventListener('touchstart', stay, { passive: false });
    return () => g.removeEventListener('touchstart', stay);
  }, []);
  const move = (e: { clientX: number; clientY: number }) => {
    const r = art.current!.getBoundingClientRect();
    const k = 330 / r.width;
    set(inField({ x: ((e.clientX - r.left) * k - 4.6) / M, y: FIELD.y - ((e.clientY - r.top) * k - TOP) / M }));
  };
  return (
    <svg ref={art} viewBox={`0 0 330 ${high}`} className={s.art} role="img" aria-label={label}>
      <rect x={X(0)} y={Y(FIELD.y)} width={FIELD.x * M} height={FIELD.y * M} rx="3" fill="#26282c" stroke={DIM} strokeWidth="2" />
      <path d={`M${X(FIELD.x / 2)} ${Y(FIELD.y)}V${Y(0)}`} stroke={DIM} strokeWidth="1" />
      <path d={`M${X(0)} ${Y(FIELD.y)}V${Y(0)}`} stroke={BLUE} strokeWidth="5" />
      <path d={`M${X(FIELD.x)} ${Y(FIELD.y)}V${Y(0)}`} stroke={RED} strokeWidth="5" />
      {children}
      {[HUB, flip(HUB)].map((h, i) => (
        <rect key={i} x={X(h.x - 0.6)} y={Y(h.y + 0.6)} width={1.2 * M} height={1.2 * M} fill="#34373d" stroke={i ? RED : BLUE} strokeWidth="2.5" />
      ))}
      <Text x={X(0)} y={16} text="Blue side" />
      <Text x={X(FIELD.x)} y={16} text="Red side" end />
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
          const by = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }[e.key];
          if (!by) return;
          e.preventDefault();
          set(inField({ x: robot.x + by[0], y: robot.y + by[1] }));
        }}
      >
        <circle cx={X(robot.x)} cy={Y(robot.y)} r="22" fill="transparent" />
        <rect x={X(robot.x) - 9} y={Y(robot.y) - 9} width="18" height="18" rx="3" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
        <circle cx={X(robot.x)} cy={Y(robot.y)} r="2.5" fill={INK} />
      </g>
      {over}
      <Text x={165} y={198} text="Drag the robot" middle />
    </svg>
  );
}
