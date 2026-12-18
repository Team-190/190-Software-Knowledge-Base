import { useEffect, useRef, useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { FIELD, inField, length, minus, type Point } from '../../model/field';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

const M = 19.4; // drawing units per meter
const LEFT = 4.6;
const TOP = 24;
/** The blue hub's center. The red one is the same spot on the other side. */
const HUB: Point = { x: 4.63, y: FIELD.y / 2 };
const HALF = 0.6;
const RED = '#e5534b';
const X = (x: number) => LEFT + x * M;
const Y = (y: number) => TOP + (FIELD.y - y) * M;

/** A tape measure from the robot to its own hub. On red, the hub in the code's constants is the wrong one. */
export function HubTape(): JSX.Element {
  const [side, setSide] = useState<'blue' | 'red'>('blue');
  const [robot, setRobot] = useState<Point>({ x: 1.2, y: 6.9 });
  const art = useRef<SVGSVGElement>(null);
  const handle = useRef<SVGGElement>(null);
  // Dragging the robot shouldn't scroll the page, and drawings ignore touch-action.
  useEffect(() => {
    const stay = (e: Event) => e.preventDefault();
    const g = handle.current!;
    g.addEventListener('touchstart', stay, { passive: false });
    return () => g.removeEventListener('touchstart', stay);
  }, []);
  const hub = side === 'blue' ? HUB : { x: FIELD.x - HUB.x, y: HUB.y };
  const far = length(minus(robot, hub));
  const wrong = length(minus(robot, HUB));
  const move = (e: { clientX: number; clientY: number }) => {
    const r = art.current!.getBoundingClientRect();
    const k = 330 / r.width;
    setRobot(inField({ x: ((e.clientX - r.left) * k - LEFT) / M, y: FIELD.y - ((e.clientY - r.top) * k - TOP) / M }));
  };
  const tape = (to: Point, text: string, color: string, dashed?: boolean) => {
    const mid = { x: X((robot.x + to.x) / 2), y: Y((robot.y + to.y) / 2) };
    // The number sits on the tape, or on the far side of the hub when the tape is too short.
    if (length(minus(robot, to)) * M < 84) Object.assign(mid, { x: X(to.x), y: Y(to.y) + (robot.y > to.y ? 30 : -30) });
    const tag = Math.max(34, Math.min(296, mid.x));
    return (
      <g>
        <path d={`M${X(robot.x)} ${Y(robot.y)}L${X(to.x)} ${Y(to.y)}`} stroke={color} strokeWidth={dashed ? 2 : 3} strokeDasharray={dashed ? '5 5' : undefined} />
        <rect x={tag - 29} y={mid.y - 10} width="58" height="20" rx="4" fill="#1e1e1e" stroke={color} strokeWidth="1.5" />
        <Text x={tag} y={mid.y + 4.5} text={text} middle bold color="#fff" />
      </g>
    );
  };
  return (
    <Frame>
      <Choice<'blue' | 'red'> label="Alliance" options={[['blue', 'We’re blue'], ['red', 'We’re red']]} value={side} set={setSide} />
      <svg
        ref={art}
        viewBox="0 0 330 204"
        className={s.art}
        role="img"
        aria-label="The field from above, with a hub on each side. A tape measure runs from the robot to the middle of its own alliance's hub. On red, a second, dashed line shows the distance to the blue hub, which is what the code would measure without flipping."
      >
        <rect x={X(0)} y={Y(FIELD.y)} width={FIELD.x * M} height={FIELD.y * M} rx="3" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <path d={`M${X(FIELD.x / 2)} ${Y(FIELD.y)}V${Y(0)}`} stroke={DIM} strokeWidth="1" />
        <path d={`M${X(0)} ${Y(FIELD.y)}V${Y(0)}`} stroke={BLUE} strokeWidth="5" />
        <path d={`M${X(FIELD.x)} ${Y(FIELD.y)}V${Y(0)}`} stroke={RED} strokeWidth="5" />
        {[HUB, { x: FIELD.x - HUB.x, y: HUB.y }].map((h, i) => (
          <g key={i}>
            <rect x={X(h.x - HALF)} y={Y(h.y + HALF)} width={HALF * 2 * M} height={HALF * 2 * M} fill="#34373d" stroke={i ? RED : BLUE} strokeWidth="2.5" />
            <circle cx={X(h.x)} cy={Y(h.y)} r="2.5" fill="#fff" />
          </g>
        ))}
        <Text x={X(0)} y={16} text="Blue side" />
        <Text x={X(FIELD.x)} y={16} text="Red side" end />
        {side === 'red' && tape(HUB, `${wrong.toFixed(1)} m`, DIM, true)}
        {tape(hub, `${far.toFixed(1)} m`, side === 'blue' ? BLUE : RED)}
        <g
          className={s.handle}
          ref={handle}
          tabIndex={0}
          role="slider"
          aria-label="Robot"
          aria-valuenow={Number(far.toFixed(1))}
          aria-valuetext={`${far.toFixed(1)} meters from the hub`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
          onKeyDown={(e) => {
            const by = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }[e.key];
            if (!by) return;
            e.preventDefault();
            setRobot(inField({ x: robot.x + by[0], y: robot.y + by[1] }));
          }}
        >
          <circle cx={X(robot.x)} cy={Y(robot.y)} r="22" fill="transparent" />
          <rect x={X(robot.x) - 9} y={Y(robot.y) - 9} width="18" height="18" rx="3" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
          <circle cx={X(robot.x)} cy={Y(robot.y)} r="2.5" fill={INK} />
        </g>
        <Text x={165} y={198} text="Drag the robot" middle />
      </svg>
      <p className={s.say} aria-live="polite">
        {side === 'blue' ? 'The tape goes to the middle of your own hub.' : `The constants only know the blue hub. Use it as it is, and the robot thinks it’s ${wrong.toFixed(1)} m away instead of ${far.toFixed(1)} m.`}
      </p>
    </Frame>
  );
}
