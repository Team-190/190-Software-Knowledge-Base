import { useMemo, useRef, useState, type JSX, type PointerEvent as Pointer, type ReactNode } from 'react';
import { COLORS } from '../../graph/Graph';
import { curve, FIELD, flip, follow, inField, lap, length, minus, rotate, wrap, type Point, type Pose } from './model/field';
import { Choice, Controls, Note, Slider, Stat, Stats, Toggle, usePlayback } from './ui';
import s from './interactive.module.css';

type Props =
  /** A direction and a push, split into x and y. */
  | { kind: 'split'; max: number }
  /** Distance and direction to something on the field. `tolerance` (degrees) adds "are we pointed at it?". */
  | { kind: 'target'; target: Point; name: string; tolerance?: number; alliance?: boolean }
  /** Field directions against the robot's own. */
  | { kind: 'relative' }
  | { kind: 'odometry'; camera?: boolean; spin?: boolean }
  /** One or more paths to pick from, with things that happen along them. */
  | { kind: 'path'; paths: { name: string; points: [number, number][]; steps?: string[]; events?: { at: number; name: string }[] }[]; reset?: boolean; events?: string; mirror?: boolean };

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;
const X = (x: number) => x * 30 + 8;
const Y = (y: number) => (FIELD.y - y) * 30 + 8;
const VIEW = `0 0 ${X(FIELD.x) + 8} ${Y(0) + 8}`;

function Field({ children, label, ...rest }: { children: ReactNode; label: string; onPointerDown?: (e: Pointer<SVGSVGElement>) => void; onPointerMove?: (e: Pointer<SVGSVGElement>) => void }): JSX.Element {
  return (
    <svg viewBox={VIEW} className={s.field} role="img" aria-label={label} {...rest}>
      <rect x="8" y="8" width={FIELD.x * 30} height={FIELD.y * 30} rx="3" className={s.carpet} />
      <line x1={X(FIELD.x / 2)} x2={X(FIELD.x / 2)} y1="8" y2={Y(0)} className={s.grid} />
      <rect x="4" y="8" width="5" height={FIELD.y * 30} fill="#3b82f6" />
      <rect x={X(FIELD.x) - 1} y="8" width="5" height={FIELD.y * 30} fill="#ef4444" />
      {children}
    </svg>
  );
}

function Robot({ pose, ghost, color = COLORS[0] }: { pose: Pose; ghost?: boolean; color?: string }): JSX.Element {
  return (
    <g transform={`translate(${X(pose.x)} ${Y(pose.y)}) rotate(${-deg(pose.heading)})`} opacity={ghost ? 0.75 : 1}>
      <rect x="-13" y="-13" width="26" height="26" rx="4" fill={ghost ? 'none' : '#26282c'} stroke={color} strokeWidth="2.5" strokeDasharray={ghost ? '4 3' : undefined} />
      <path d="M3 -6 L11 0 L3 6" fill="none" stroke={color} strokeWidth="2.5" />
    </g>
  );
}

function Arrow({ from, by, color, name }: { from: { x: number; y: number }; by: Point; color: string; name?: string }): JSX.Element | null {
  const size = Math.hypot(by.x, by.y);
  if (size < 2) return null;
  const a = deg(Math.atan2(by.y, by.x));
  return (
    <g transform={`translate(${from.x} ${from.y})`}>
      <g transform={`rotate(${a})`}>
        <line x1="0" x2={Math.max(0, size - 7)} y1="0" y2="0" stroke={color} strokeWidth="3" />
        <path d={`M${size} 0 l-9 -5 v10 z`} fill={color} />
      </g>
      {name && (
        <text x={by.x * 1.1 + (by.x >= 0 ? 6 : -6)} y={by.y * 1.1} dy="0.35em" textAnchor={by.x >= 0 ? 'start' : 'end'} className={s.stateName}>
          {name}
        </text>
      )}
    </g>
  );
}

export default function FieldCanvas(p: Props): JSX.Element {
  switch (p.kind) {
    case 'split':
      return <Split max={p.max} />;
    case 'target':
      return <Target {...p} />;
    case 'relative':
      return <Relative />;
    case 'odometry':
      return <Odometry camera={p.camera} spin={p.spin} />;
    case 'path':
      return <Paths {...p} />;
  }
}

function Split({ max }: { max: number }): JSX.Element {
  const [angle, setAngle] = useState(30);
  const [push, setPush] = useState(1);
  const v = rotate({ x: push * max, y: 0 }, rad(angle));
  // Forward is up the page, like looking out from behind the driver station; left is left.
  const k = 88 / max;
  const tip = { x: -v.y * k, y: -v.x * k };
  return (
    <>
      <svg viewBox="-190 -112 380 224" className={s.plot} role="img" aria-label={`${v.x.toFixed(1)} meters per second forward and ${v.y.toFixed(1)} to the left`}>
        <circle r="88" className={s.ring} />
        <line x1="0" x2="0" y1="-100" y2="100" className={s.grid} />
        <line x1="-100" x2="100" y1="0" y2="0" className={s.grid} />
        <text x="6" y="-100" className={s.tick}>
          +x, forward
        </text>
        <text x="-104" y="0" dy="0.35em" textAnchor="end" className={s.tick}>
          +y, left
        </text>
        <line x1={tip.x} x2={tip.x} y1="0" y2={tip.y} className={s.ideal} />
        <line x1="0" x2={tip.x} y1={tip.y} y2={tip.y} className={s.ideal} />
        <Arrow from={{ x: 0, y: 0 }} by={{ x: 0, y: tip.y }} color={COLORS[2]} />
        <Arrow from={{ x: 0, y: 0 }} by={{ x: tip.x, y: 0 }} color={COLORS[3]} />
        <Arrow from={{ x: 0, y: 0 }} by={tip} color={COLORS[0]} />
      </svg>
      <Controls>
        <Slider label="Stick direction" value={angle} set={setAngle} min={-180} max={180} step={5} unit="°" />
        <Slider label="How hard" value={push} set={setPush} min={0} max={1} step={0.05} />
      </Controls>
      <Stats>
        <Stat label="Total speed" value={`${(push * max).toFixed(2)} m/s`} />
        <Stat label="Part along x (green)" value={`${v.x.toFixed(2)} m/s`} />
        <Stat label="Part along y (yellow)" value={`${v.y.toFixed(2)} m/s`} />
      </Stats>
    </>
  );
}

function Target({ target, name, tolerance, alliance }: Extract<Props, { kind: 'target' }>): JSX.Element {
  const [robot, setRobot] = useState<Pose>({ x: 2.2, y: 2, heading: tolerance ? rad(-170) : 0 });
  const [red, setRed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const svg = useRef<SVGSVGElement | null>(null);
  const real = red ? flip({ ...target, heading: 0 }) : { ...target, heading: 0 };
  const used = red && !flipped ? target : real;
  const d = minus(used, robot);
  const aim = Math.atan2(d.y, d.x);
  const off = wrap(aim - robot.heading);
  const plain = Math.abs(deg(aim) - deg(robot.heading));
  const drag = (e: Pointer<SVGSVGElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    svg.current = e.currentTarget;
    const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    setRobot((r) => ({ ...r, ...inField({ x: (at.x - 8) / 30, y: FIELD.y - (at.y - 8) / 30 }) }));
  };
  return (
    <>
      <Field label={`The robot is ${length(d).toFixed(1)} meters from the ${name}`} onPointerDown={drag} onPointerMove={drag}>
        <line x1={X(robot.x)} y1={Y(robot.y)} x2={X(used.x)} y2={Y(used.y)} className={s.ideal} />
        {used !== real && (
          <g transform={`translate(${X(used.x)} ${Y(used.y)})`}>
            <circle r="11" className={s.ring} />
            <text y="26" textAnchor="middle" className={s.rowName}>
              where the code thinks it is
            </text>
          </g>
        )}
        <g transform={`translate(${X(real.x)} ${Y(real.y)})`}>
          <circle r="11" fill={red ? '#ef4444' : '#3b82f6'} />
          <text y="-17" textAnchor="middle" className={s.stateName}>
            {name}
          </text>
        </g>
        <Robot pose={robot} />
      </Field>
      <Controls>
        <Slider label="Robot x" value={robot.x} set={(x) => setRobot({ ...robot, x })} min={0.5} max={16} step={0.1} unit="m" />
        <Slider label="Robot y" value={robot.y} set={(y) => setRobot({ ...robot, y })} min={0.5} max={7.5} step={0.1} unit="m" />
        {tolerance && <Slider label="Robot heading" value={Math.round(deg(robot.heading))} set={(h) => setRobot({ ...robot, heading: rad(h) })} min={-180} max={180} step={1} unit="°" />}
        {alliance && <Choice label="Alliance" options={['blue', 'red']} value={red ? 'red' : 'blue'} set={(v) => setRed(v === 'red')} />}
        {alliance && red && <Toggle label="Flip the position for red" on={flipped} set={setFlipped} />}
      </Controls>
      <Stats>
        {!tolerance && <Stat label="Across (x)" value={`${d.x.toFixed(2)} m`} />}
        {!tolerance && <Stat label="Up (y)" value={`${d.y.toFixed(2)} m`} />}
        {!tolerance && <Stat label="Straight-line distance" value={`${length(d).toFixed(2)} m`} good={alliance && red ? flipped : undefined} />}
        {tolerance && <Stat label="Should face" value={`${deg(aim).toFixed(0)}°`} />}
        {tolerance && <Stat label="Plain subtraction" value={`${plain.toFixed(0)}° apart`} good={plain <= tolerance} />}
        {tolerance && <Stat label="Shortest turn" value={`${Math.abs(deg(off)).toFixed(0)}° away`} good={Math.abs(deg(off)) <= tolerance} />}
      </Stats>
      <Note>Drag the robot, or use the sliders.{tolerance ? ` Within ${tolerance}° counts as aimed.` : ''}</Note>
    </>
  );
}

function Relative(): JSX.Element {
  const [heading, setHeading] = useState(90);
  const [stick, setStick] = useState<'away' | 'left' | 'right' | 'back'>('away');
  const [convert, setConvert] = useState<'off' | 'on'>('off');
  const push = { away: { x: 2.2, y: 0 }, back: { x: -2.2, y: 0 }, left: { x: 0, y: 2.2 }, right: { x: 0, y: -2.2 } }[stick];
  const sent = convert === 'on' ? rotate(push, -rad(heading)) : push;
  const goes = rotate(sent, rad(heading));
  const robot = { x: 6.5, y: 4, heading: rad(heading) };
  const k = 42;
  const right = length(minus(goes, push)) < 0.05;
  return (
    <>
      <Field label={`The driver pushes ${stick}. The robot goes ${right ? 'that way' : 'a different way'}.`}>
        <text x={X(0.4)} y={Y(0.4)} className={s.rowName}>
          driver stands here, looking right →
        </text>
        <Arrow from={{ x: X(1.7), y: Y(4) }} by={{ x: push.x * k * 0.7, y: -push.y * k * 0.7 }} color="#d6d6d6" name="stick" />
        <Arrow from={{ x: X(robot.x), y: Y(robot.y) }} by={{ x: goes.x * k, y: -goes.y * k }} color={right ? COLORS[2] : COLORS[1]} name="robot moves" />
        <Robot pose={robot} />
      </Field>
      <Controls>
        <Choice label="Push the stick" options={['away', 'back', 'left', 'right']} value={stick} set={setStick} />
        <Slider label="Robot heading" value={heading} set={setHeading} min={-180} max={180} step={5} unit="°" />
        <Choice label="Rotate by the heading first" options={['off', 'on']} value={convert} set={setConvert} />
      </Controls>
      <Stats>
        <Stat label="Sent to the robot: toward its nose" value={`${sent.x.toFixed(1)} m/s`} />
        <Stat label="Sent to the robot: toward its left" value={`${sent.y.toFixed(1)} m/s`} />
        <Stat label="Goes where the driver pushed" value={right ? 'yes' : 'no'} good={right} />
      </Stats>
    </>
  );
}

const LAP = curve([{ x: 2, y: 2 }, { x: 5, y: 6.3 }, { x: 9, y: 5.5 }, { x: 13.5, y: 6.2 }, { x: 14, y: 2.4 }, { x: 9, y: 1.6 }, { x: 4, y: 3.4 }], 240);

function Odometry({ camera, spin }: { camera?: boolean; spin?: boolean }): JSX.Element {
  const [slip, setSlip] = useState(8);
  const [cam, setCam] = useState(!!spin);
  const [trust, setTrust] = useState(true);
  const time = usePlayback(8);
  const track = useMemo(() => lap(LAP, { slip: slip / 100, camera: cam, trustSpinning: !!spin && trust }), [slip, cam, trust, spin]);
  const i = Math.round((time.t / 8) * (track.length - 1));
  const now = track[i];
  const line = (key: 'real' | 'guess') => track.slice(0, i + 1).map((p, n) => `${n ? 'L' : 'M'}${X(p[key].x).toFixed(1)} ${Y(p[key].y).toFixed(1)}`).join('');
  const off = length(minus(now.real, now.guess));
  const worst = Math.max(...track.map((p) => length(minus(p.real, p.guess))));
  return (
    <>
      <Field label={`The robot's guess is ${off.toFixed(2)} meters off`}>
        <path d={line('real')} fill="none" stroke={COLORS[0]} strokeWidth="2" />
        <path d={line('guess')} fill="none" stroke={COLORS[1]} strokeWidth="2" strokeDasharray="5 4" />
        {track.slice(0, i + 1).map((p, n) => p.seen && <circle key={n} cx={X(p.seen.x)} cy={Y(p.seen.y)} r="3" fill={COLORS[3]} />)}
        <Robot pose={now.real} />
        <Robot pose={now.guess} ghost color={COLORS[1]} />
      </Field>
      {time.bar}
      <Controls>
        <Slider label="Wheels slip" value={slip} set={setSlip} min={0} max={15} step={1} unit="%" />
        {camera && <Toggle label="Camera helps" on={cam} set={setCam} />}
        {spin && <Toggle label="Use the camera even while spinning fast" on={trust} set={setTrust} />}
      </Controls>
      <Stats>
        <Stat label="Guess is off by" value={`${off.toFixed(2)} m`} />
        <Stat label="Worst of the lap" value={`${worst.toFixed(2)} m`} />
        {spin && <Stat label="Spinning fast" value={now.spinning ? 'yes' : 'no'} />}
      </Stats>
      <p className={s.key}>
        Solid blue: where the robot is. Dashed orange: where it thinks it is.{camera || spin ? ' Yellow dots: what the camera says.' : ''}
      </p>
    </>
  );
}

function Paths({ paths, reset, events, mirror }: Extract<Props, { kind: 'path' }>): JSX.Element {
  const [pick, setPick] = useState(paths[0].name);
  const [knows, setKnows] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [red, setRed] = useState(false);
  const path = paths.find((p) => p.name === pick)!;
  const time = usePlayback(6);
  const drawn = useMemo(() => {
    const line = curve(path.points.map(([x, y]) => ({ x, y })), 200);
    return red ? line.map((p) => flip({ ...p, heading: 0 })) : line;
  }, [path, red]);
  // Nobody told the robot where it is: it believes it's a bit down the wall from where it was put.
  const believed = reset && !knows ? { x: drawn[0].x + (red ? 1.3 : -1.3), y: drawn[0].y + (red ? -1.1 : 1.1) } : drawn[0];
  const real = useMemo(() => follow(drawn, drawn[0], believed), [drawn, believed.x, believed.y]);
  const i = Math.round((time.t / 6) * 200);
  const ahead = real[Math.min(200, i + 2)];
  const back = real[Math.max(0, Math.min(198, i) - 1)];
  const pose = { ...real[i], heading: Math.atan2(ahead.y - back.y, ahead.x - back.x) };
  const miss = length(minus(real[200], drawn[200]));
  const line = (list: Point[]) => list.map((p, n) => `${n ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  const steps = path.steps ?? [];
  return (
    <>
      <Field label={`The robot follows ${path.name} and ends ${miss.toFixed(1)} meters from its end`}>
        <path d={line(drawn)} fill="none" className={s.ideal} />
        <path d={line(real.slice(0, i + 1))} fill="none" stroke={COLORS[0]} strokeWidth="2.5" />
        {path.events?.map((e) => {
          const p = drawn[Math.round(e.at * 200)];
          const hit = registered && i >= e.at * 200;
          return (
            <g key={e.name + e.at} transform={`translate(${X(p.x)} ${Y(p.y)})`}>
              <circle r="6" fill={hit ? COLORS[2] : '#1b1b1d'} stroke={COLORS[2]} strokeWidth="2" />
              <text y="-12" textAnchor="middle" className={s.stateName}>
                {e.name}
              </text>
            </g>
          );
        })}
        <Robot pose={pose} />
      </Field>
      {time.bar}
      <Controls>
        {paths.length > 1 && <Choice label="Auto" options={paths.map((p) => p.name)} value={pick} set={(v) => (setPick(v), time.set(0))} />}
        {mirror && <Choice label="Alliance" options={['blue', 'red']} value={red ? 'red' : 'blue'} set={(v) => (setRed(v === 'red'), time.set(0))} />}
        {reset && <Toggle label="Tell the robot where it starts" on={knows} set={setKnows} />}
        {events && <Toggle label={events} on={registered} set={setRegistered} />}
      </Controls>
      {steps.length > 0 && (
        <ol className={s.steps}>
          {steps.map((t, n) => (
            <li key={t} className={time.t >= (6 * n) / steps.length ? s.reached : undefined}>
              {t}
            </li>
          ))}
        </ol>
      )}
      <Stats>
        {reset && <Stat label="Misses the end by" value={`${miss.toFixed(1)} m`} good={miss < 0.2} />}
        {events && <Stat label="Happened along the way" value={registered ? path.events?.filter((e) => i >= e.at * 200).map((e) => e.name).join(', ') || 'nothing yet' : 'nothing'} />}
      </Stats>
    </>
  );
}
