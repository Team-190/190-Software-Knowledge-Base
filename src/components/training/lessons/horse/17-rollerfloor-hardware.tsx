import { useEffect, useRef, useState, type JSX, type PointerEvent } from 'react';
import { Arrow, BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { calm, Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

// Horse's real gears. Two units of radius per tooth, so the teeth of both gears are the same size.
const SMALL = 16;
const BIG = 84;
const FULL = BIG / SMALL;
const LEADER: [number, number] = [65, 112];
const FLOOR: [number, number] = [165, 112];
const FOLLOWER: [number, number] = [265, 112];
const CRANK = 42;

/** A gear's outline around (0, 0), with a tooth centered at angle 0. */
function outline(teeth: number): string {
  const step = (2 * Math.PI) / teeth;
  const at = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  const points = Array.from({ length: teeth }, (_, i) => {
    const a = i * step;
    return [at(teeth - 2, a - step * 0.3), at(teeth + 1.7, a - step * 0.14), at(teeth + 1.7, a + step * 0.14), at(teeth - 2, a + step * 0.3)].join('L');
  });
  return `M${points.join('L')}Z`;
}
const SMALL_GEAR = outline(SMALL);
const BIG_GEAR = outline(BIG);

type Follower = 'aligned' | 'opposed';

/** Crank the motor by hand and count its turns until the floor has gone around once. */
export function GearCrank(): JSX.Element {
  const [turns, setTurns] = useState(0); // of the motor; the other way is negative
  const [follower, setFollower] = useState<Follower>('aligned');
  const grabbed = useRef<number | undefined>(undefined);
  const frame = useRef(0);
  const stuck = follower === 'opposed';
  const handle = useRef<SVGCircleElement>(null);
  useEffect(() => {
    // `touch-action` doesn't work on shapes inside an SVG, so this is what keeps the page from scrolling instead.
    const el = handle.current!;
    const hold = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', hold, { passive: false });
    return () => {
      el.removeEventListener('touchstart', hold);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  const limit = stuck ? 0.02 : FULL;
  const turn = (by: number) => setTurns((t) => Math.max(-limit, Math.min(limit, t + by)));
  const angle = (e: PointerEvent<SVGElement>) => {
    const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const k = 330 / r.width;
    return Math.atan2((e.clientY - r.top) * k - LEADER[1], (e.clientX - r.left) * k - LEADER[0]) / (2 * Math.PI);
  };
  const once = () => {
    cancelAnimationFrame(frame.current);
    const from = turns;
    const to = Math.min(limit, turns + 1);
    if (calm()) return setTurns(to);
    const began = performance.now();
    const tick = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - began) / 900));
      setTurns(from + (to - from) * k);
      if (k < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  const change = (f: Follower) => {
    cancelAnimationFrame(frame.current);
    setTurns(0);
    setFollower(f);
  };

  const floor = turns / FULL;
  const done = Math.abs(floor) > 0.9999;
  const back = turns < 0;
  const deg = turns * 360;
  const half = 180 / SMALL; // a gap of the small gear meets a tooth of the big one
  const push = (x: number, down: boolean, color: string) => <Arrow from={[x, down ? 92 : 132]} to={[x, down ? 132 : 92]} color={color} width={3.5} />;
  return (
    <Frame>
      <svg
        viewBox="0 0 330 216"
        className={s.art}
        role="img"
        aria-label="A big gear with 84 teeth in the middle, and a small motor gear with 16 teeth on each side of it. The left motor, the leader, has a crank. When both motors turn the same way, they push the big gear around together. When the second motor turns the opposite way, it pushes against the leader and nothing moves."
      >
        <g transform={`translate(${FLOOR.join()}) rotate(${-floor * 360})`}>
          <path d={BIG_GEAR} fill="#34373d" stroke={INK} strokeWidth="1.2" />
          <circle cy="-68" r="7" fill={BLUE} />
        </g>
        <path d="M159 8h12l-6 10z" fill={BLUE} />
        <Text x={165} y={108} text="Floor gear" middle bold />
        <Text x={165} y={124} text={`${BIG} teeth`} middle />
        {push(94, !back, BLUE)}
        {push(236, stuck ? !back : back, stuck ? ORANGE : BLUE)}
        <g transform={`translate(${FOLLOWER.join()}) rotate(${(stuck ? -deg : deg) + half})`}>
          <path d={SMALL_GEAR} fill={stuck ? '#6b3a26' : '#1c4f8f'} stroke={INK} strokeWidth="1.2" />
          <circle r="3.5" fill={INK} />
        </g>
        <g transform={`translate(${LEADER.join()})`}>
          <path d={SMALL_GEAR} transform={`rotate(${deg + half})`} fill="#1c4f8f" stroke={INK} strokeWidth="1.2" />
          <circle r={CRANK} fill="none" stroke={DIM} strokeDasharray="3 5" />
          <g transform={`rotate(${deg})`}>
            <path d={`M0 0V${-CRANK}`} stroke="#fff" strokeWidth="6" strokeLinecap="round" />
            <circle r="5" fill="#fff" />
            <circle cy={-CRANK} r="11" fill="#fff" stroke={BLUE} strokeWidth="3" />
            <circle
              ref={handle}
              cy={-CRANK}
              r="26"
              fill="transparent"
              className={s.handle}
              onPointerDown={(e) => {
                cancelAnimationFrame(frame.current);
                e.currentTarget.setPointerCapture(e.pointerId);
                grabbed.current = angle(e);
              }}
              onPointerMove={(e) => {
                if (grabbed.current === undefined) return;
                const now = angle(e);
                const by = now - grabbed.current;
                turn(by - Math.round(by)); // the short way around
                grabbed.current = now;
              }}
              onPointerUp={() => (grabbed.current = undefined)}
              onPointerCancel={() => (grabbed.current = undefined)}
            />
          </g>
        </g>
        {turns === 0 && <Text x={4} y={44} text="drag me around" />}
        <Text x={65} y={178} text="Leader" middle bold />
        <Text x={65} y={193} text={`${SMALL} teeth`} middle />
        <Text x={326} y={178} text="Second motor" end bold />
        <Text x={326} y={193} text={`${SMALL} teeth`} end />
      </svg>
      <dl className={s.counts}>
        <div>
          <dt>Motor turns</dt>
          <dd>{stuck ? '0.00' : Math.abs(turns).toFixed(2)}</dd>
        </div>
        <div>
          <dt>Floor turns</dt>
          <dd>{stuck ? '0.00' : Math.abs(floor).toFixed(2)}</dd>
        </div>
      </dl>
      <div className={s.controls}>
        <button type="button" onClick={once} disabled={turns >= FULL}>
          Turn the motor once
        </button>
        <button type="button" onClick={() => change(follower)} disabled={turns === 0}>
          Start over
        </button>
        <Choice label="The second motor" options={[['aligned', 'Aligned'], ['opposed', 'Opposed']]} value={follower} set={change} />
      </div>
      <p className={s.say} aria-live="polite">
        {stuck ? 'The motors push against each other. The floor can’t move, and both motors get hot.' : done ? 'The floor has gone around once. The motor turns above are the gear ratio.' : 'Both motors push the same way around. Turn the crank until the blue dot is back at the top.'}
      </p>
    </Frame>
  );
}
