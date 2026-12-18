import { useEffect, useRef, type JSX, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { BLUE, DIM } from '../../figure/art';
import type { Point } from '../../model/field';
import s from '../lessons.module.css';

type Grip = { ref: RefObject<SVGGElement>; className: string; onPointerDown: (e: PointerEvent<SVGGElement>) => void; onPointerMove: (e: PointerEvent<SVGGElement>) => void; onPointerUp: () => void; onPointerCancel: () => void };
/** What a part of a drawing needs to be dragged: `move` gets where the pointer is, in the drawing's units. */
export function useGrip(move: (x: number, y: number) => void, done: () => void = () => {}): Grip {
  const ref = useRef<SVGGElement>(null);
  // Dragging shouldn't scroll the page, and drawings ignore touch-action.
  useEffect(() => {
    const g = ref.current!;
    const stay = (e: Event) => e.preventDefault();
    g.addEventListener('touchstart', stay, { passive: false });
    return () => g.removeEventListener('touchstart', stay);
  }, []);
  const at = (e: PointerEvent<SVGGElement>) => {
    const svg = e.currentTarget.ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const k = svg.viewBox.baseVal.width / r.width;
    move((e.clientX - r.left) * k, (e.clientY - r.top) * k);
  };
  return {
    ref,
    className: s.handle,
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      at(e);
    },
    onPointerMove: (e) => e.currentTarget.hasPointerCapture(e.pointerId) && at(e),
    onPointerUp: done,
    onPointerCancel: done,
  };
}

/** A push inside the circle the stick can reach. */
export const within = (p: Point): Point => {
  const k = Math.max(1, Math.hypot(p.x, p.y));
  return { x: p.x / k, y: p.y / k };
};

/**
 * A joystick from above to push around. `at` uses the page's directions: x to the right and y up, -1 to 1.
 * It stays where it's put unless `release` moves it.
 */
export function Stick({ x, y, r = 34, at, set, label, flat, release }: { x: number; y: number; r?: number; at: Point; set: (p: Point) => void; label: string; /** Only moves left and right. */ flat?: boolean; release?: () => void }): JSX.Element {
  const put = (p: Point) => set(within(flat ? { x: p.x, y: 0 } : p));
  const grip = useGrip((px, py) => put({ x: (px - x) / r, y: (y - py) / r }), release);
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
    if (!by) return;
    e.preventDefault();
    put({ x: Math.round((at.x + by[0]) * 100) / 100, y: Math.round((at.y + by[1]) * 100) / 100 });
  };
  return (
    <g {...grip} tabIndex={0} role="slider" aria-label={label} aria-valuenow={Math.round(Math.hypot(at.x, at.y) * 100)} aria-valuetext={`${Math.round(at.x * 100)}% right, ${Math.round(at.y * 100)}% up`} onKeyDown={keys}>
      <circle cx={x} cy={y} r={r + 12} fill="transparent" />
      <circle cx={x} cy={y} r={r} fill="#1a1a1a" stroke={DIM} strokeWidth="2" />
      <path d={`M${x - r} ${y}h${2 * r}${flat ? '' : `M${x} ${y - r}v${2 * r}`}`} stroke={DIM} strokeWidth="1" opacity="0.6" />
      <path d={`M${x} ${y}L${x + at.x * r} ${y - at.y * r}`} stroke={BLUE} strokeWidth="3" />
      <circle cx={x + at.x * r} cy={y - at.y * r} r="11" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
    </g>
  );
}
