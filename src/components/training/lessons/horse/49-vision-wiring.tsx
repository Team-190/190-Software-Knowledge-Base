import { useMemo, useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { curve, length, minus, rotate, wrap, type Point, type Pose } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { deg, HalfField, mx, my } from './map';

/** This year's tags on the blue half: x, y, and which way each faces. */
const TAGS: [number, number, number][] = [
  [4.65, 0.63, 0], [4.61, 3.42, 270], [5.22, 3.67, 0], [5.22, 4.02, 0], [4.61, 4.62, 90], [4.65, 7.41, 0], [4.57, 7.41, 180], [4.26, 4.62, 90],
  [4.01, 4.38, 180], [4.01, 4.02, 180], [4.26, 3.42, 270], [4.57, 0.63, 180], [0.01, 0.65, 0], [0.01, 1.08, 0], [0.01, 3.73, 0], [0.01, 4.16, 0],
];
/** Where Horse's two cameras sit, which way they look, and how wide and far they see. */
export type Cameras = Record<string, Point & { way: number; name: string }>;
const CAMERAS: Cameras = { shooter: { x: -0.32, y: 0, way: 180, name: 'Shooter camera' }, left: { x: 0, y: 0.34, way: 90, name: 'Left camera' } };
const WIDE = 41;
const FAR = 4.5;
const LAP = curve([{ x: 2, y: 5.4 }, { x: 3.6, y: 6.5 }, { x: 5.6, y: 6.4 }, { x: 6.3, y: 5 }, { x: 7.1, y: 3.6 }, { x: 6.6, y: 2 }, { x: 4.6, y: 1.5 }, { x: 2.2, y: 1.6 }, { x: 1.9, y: 3 }, { x: 3.3, y: 3.9 }], 420);
const SECONDS = 14;

type Step = { real: Pose; guess: Point; sees: { camera: string; tag: number }[] };
/** A drive around the hub. The wheels slip a little and the gyro drifts, so the guess wanders, until a camera sees a tag. */
function drive(cameras: Cameras, on: string[]): Step[] {
  let guess: Point = LAP[0];
  return LAP.map((p, i) => {
    const next = LAP[Math.min(i + 1, LAP.length - 1)];
    const back = LAP[Math.max(0, i - 1)];
    const heading = Math.atan2(next.y - back.y, next.x - back.x);
    const moved = rotate(minus(p, back), 0.0007 * i);
    guess = { x: guess.x + moved.x * 1.05, y: guess.y + moved.y * 1.05 };
    const sees = on.flatMap((camera) => {
      const c = cameras[camera];
      const spot = rotate(c, heading);
      const at = { x: p.x + spot.x, y: p.y + spot.y };
      return TAGS.flatMap(([x, y, face], tag) => {
        const to = minus({ x, y }, at);
        const inView = Math.abs(deg(wrap(Math.atan2(to.y, to.x) - heading - (c.way * Math.PI) / 180))) < WIDE && length(to) < FAR;
        const facingUs = -to.x * Math.cos((face * Math.PI) / 180) - to.y * Math.sin((face * Math.PI) / 180) > 0.3;
        return inView && facingUs ? [{ camera, tag }] : [];
      });
    });
    if (sees.length) guess = { x: guess.x + (p.x - guess.x) * 0.08, y: guess.y + (p.y - guess.y) * 0.08 };
    return { real: { ...p, heading }, guess, sees };
  });
}

/** Wheels alone drift. Every time a camera sees a tag, the guess gets pulled back to where the robot really is. */
export function TwoCameras({ cameras = CAMERAS }: { /** Where they sit, in meters from the middle, and which way they look, in degrees from the nose. */ cameras?: Cameras }): JSX.Element {
  const [on, setOn] = useState<string[]>([]);
  const [t, setT] = useState(0);
  const steps = useMemo(() => drive(cameras, on), [cameras, on]);
  const box = useFrames((dt) => t < SECONDS && setT(Math.min(SECONDS, t + dt)));
  const now = steps[Math.round((t / SECONDS) * (steps.length - 1))];
  const off = length(minus(now.real, now.guess));
  const cone = (camera: string) => {
    const c = cameras[camera];
    const spot = rotate(c, now.real.heading);
    const at = { x: now.real.x + spot.x, y: now.real.y + spot.y };
    const edge = (by: number) => {
      const a = now.real.heading + ((c.way + by) * Math.PI) / 180;
      return `${mx(at.x + 1.9 * Math.cos(a))} ${my(at.y + 1.9 * Math.sin(a))}`;
    };
    const lit = now.sees.some((x) => x.camera === camera);
    return <path key={camera} d={`M${mx(at.x)} ${my(at.y)}L${edge(-WIDE)}L${edge(0)}L${edge(WIDE)}Z`} fill={lit ? GREEN : INK} opacity={lit ? 0.35 : 0.14} />;
  };
  const set = (camera: string) => (v: boolean) => {
    setOn(v ? [...on, camera] : on.filter((c) => c !== camera));
    setT(calm() ? SECONDS : 0);
  };
  return (
    <Frame box={box}>
      <HalfField aria-label="The robot driving around the hub. A dashed outline shows where the code thinks it is. Without cameras, the outline drifts away. With cameras, it's pulled back every time one of them sees a tag.">
        {TAGS.map(([x, y, face], i) => {
          const seen = now.sees.some((v) => v.tag === i);
          const a = (face * Math.PI) / 180;
          return <path key={i} d={`M${mx(x + 0.13 * Math.sin(a))} ${my(y - 0.13 * Math.cos(a))}L${mx(x - 0.13 * Math.sin(a))} ${my(y + 0.13 * Math.cos(a))}`} stroke={seen ? '#9be3c0' : '#fff'} strokeWidth={seen ? 8 : 5} />;
        })}
        {on.map(cone)}
        {now.sees.map(({ camera, tag }) => {
          const spot = rotate(cameras[camera], now.real.heading);
          return <path key={`${camera}${tag}`} d={`M${mx(now.real.x + spot.x)} ${my(now.real.y + spot.y)}L${mx(TAGS[tag][0])} ${my(TAGS[tag][1])}`} stroke={GREEN} strokeWidth="1.5" strokeDasharray="4 4" />;
        })}
        <RobotTop x={mx(now.real.x)} y={my(now.real.y)} heading={deg(now.real.heading)} size={13} />
        <RobotTop x={mx(now.guess.x)} y={my(now.guess.y)} heading={deg(now.real.heading)} size={13} ghost />
        <Text x={14} y={300} text="white: tags" />
        <Text x={322} y={300} text="dashed: where it thinks it is" end color={ORANGE} />
      </HalfField>
      <p className={s.big}>
        {off.toFixed(2)} m <span>off</span>
      </p>
      <div className={s.controls}>
        {Object.entries(cameras).map(([key, c]) => (
          <Check key={key} label={c.name} on={on.includes(key)} set={set(key)} />
        ))}
        <button type="button" onClick={() => setT(calm() ? SECONDS : 0)}>
          Drive again
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {!on.length ? 'Wheels only. Every slip stays in the guess, and nothing can tell the robot about it.' : on.length > 1 ? 'Cameras that look different ways see a tag more of the time.' : 'It helps whenever this camera sees a tag. The rest of the time, the guess wanders off again.'}
      </p>
    </Frame>
  );
}
