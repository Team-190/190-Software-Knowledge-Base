import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

/** A practice robot, not Horse: its numbers aren't in the lesson's table. */
const SPOTS = ['2', '3', '4'] as const;
type Spot = (typeof SPOTS)[number];
const M = 50; // drawing units per meter
const HUB = 286;
const FLOOR = 214;
const TOP = 1.83;
const HALF = 0.53;
const START = 0.5;

type Result = { path: [number, number][]; say: string; good: boolean };
/** One shot: points 0.02 s apart, in meters from the robot, until it lands. */
function fly(far: number, hood: number, speed: number): Result {
  const v = speed * 0.045;
  const a = ((80 - hood) * Math.PI) / 180;
  const path: [number, number][] = [];
  for (let t = 0; ; t += 0.02) {
    const x = v * Math.cos(a) * t;
    const y = START + v * Math.sin(a) * t - 4.905 * t * t;
    path.push([x, y]);
    const falling = v * Math.sin(a) < 9.81 * t;
    if (y < TOP && x >= far - HALF && x <= far + HALF && !falling) return { path, good: false, say: 'It hit the side of the hub.' };
    if (falling && y <= TOP) {
      const off = x - far;
      if (Math.abs(off) < HALF - 0.08) return { path, good: true, say: 'It’s in! That’s a row for the table.' };
      return { path, good: false, say: `Too ${off < 0 ? 'short' : 'long'}, by about ${Math.max(0.1, Math.abs(off) - HALF + 0.08).toFixed(1)} m. Change one number and shoot again.` };
    }
  }
}

/** Where a shot table comes from: shoot from a mark until it goes in, then write down what worked. */
export function MeasureShots(): JSX.Element {
  const [spot, setSpot] = useState<Spot>('3');
  const [hood, setHood] = useState(6);
  const [speed, setSpeed] = useState(140);
  const [shot, setShot] = useState<Result>();
  const [at, setAt] = useState(0);
  const [rows, setRows] = useState<Partial<Record<Spot, [number, number]>>>({});
  const far = Number(spot);
  const x = HUB - far * M;
  const done = !!shot && at >= shot.path.length - 1;
  const land = (r: Result) => r.good && setRows((all) => ({ ...all, [spot]: [hood, speed] }));
  const box = useFrames((dt) => {
    if (!shot || done) return;
    const next = Math.min(shot.path.length - 1, at + dt * 60);
    setAt(next);
    if (next >= shot.path.length - 1) land(shot);
  });
  const fresh = <T,>(set: (v: T) => void) => (v: T) => {
    setShot(undefined);
    set(v);
  };
  const shoot = () => {
    const r = fly(far, hood, speed);
    setShot(r);
    setAt(calm() ? r.path.length - 1 : 0);
    if (calm()) land(r);
  };
  const point = ([a, b]: [number, number]) => `${(x + a * M).toFixed(1)} ${(FLOOR - b * M).toFixed(1)}`;
  const full = Object.keys(rows).length === SPOTS.length;
  return (
    <Frame box={box}>
      <Choice<Spot> label="Meters from the hub" options={SPOTS.map((d) => [d, `${d} m away`])} value={spot} set={fresh(setSpot)} />
      <svg
        viewBox="0 0 330 238"
        className={s.art}
        role="img"
        aria-label="A practice robot on a mark in front of the hub, seen from the side. Shooting draws the path of the fuel. When it lands in the hub, the hood angle and flywheel speed that worked go into the table below."
      >
        <path d={`M0 ${FLOOR}H330`} stroke={DIM} strokeWidth="1.5" />
        {SPOTS.map((d) => (
          <g key={d}>
            <path d={`M${HUB - Number(d) * M} ${FLOOR}v7`} stroke={d === spot ? '#fff' : DIM} strokeWidth="2" />
            <Text x={HUB - Number(d) * M} y={FLOOR + 20} text={`${d} m`} middle bold={d === spot} />
          </g>
        ))}
        <path d={`M${HUB - HALF * M} ${FLOOR}V${FLOOR - TOP * M}M${HUB + HALF * M} ${FLOOR}V${FLOOR - TOP * M}M${HUB - HALF * M} ${FLOOR - TOP * M + 22}H${HUB + HALF * M}`} stroke={INK} strokeWidth="3" fill="none" />
        <Text x={HUB} y={FLOOR - 30} text="Hub" middle bold />
        {shot && <path d={`M${shot.path.slice(0, Math.floor(at) + 1).map(point).join('L')}`} fill="none" stroke={done ? (shot.good ? GREEN : ORANGE) : FUEL} strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />}
        <g fill="#34373d" stroke={INK} strokeWidth="2">
          <rect x={x - 22} y={FLOOR - 26} width="44" height="18" rx="3" />
          <circle cx={x - 13} cy={FLOOR - 6} r="6" />
          <circle cx={x + 13} cy={FLOOR - 6} r="6" />
        </g>
        <path d={`M${x} ${FLOOR - 25}l${Math.cos(((80 - hood) * Math.PI) / 180) * 24} ${-Math.sin(((80 - hood) * Math.PI) / 180) * 24}`} stroke={BLUE} strokeWidth="7" strokeLinecap="round" />
        {shot && <circle {...(([cx, cy]) => ({ cx, cy }))(point(shot.path[Math.floor(at)]).split(' '))} r="6" fill={FUEL} />}
      </svg>
      <label className={s.slide}>
        <span className={s.named}>Hood</span>
        <input type="range" min={0} max={34} step={2} value={hood} onChange={(e) => fresh(setHood)(Number(e.target.value))} />
        <span className={s.reading}>{hood}°</span>
      </label>
      <label className={s.slide}>
        <span className={s.named}>Flywheel</span>
        <input type="range" min={110} max={200} step={5} value={speed} onChange={(e) => fresh(setSpeed)(Number(e.target.value))} />
        <span className={s.reading}>{speed} rad/s</span>
      </label>
      <button type="button" onClick={shoot} disabled={!!shot && !done}>
        Shoot
      </button>
      <p className={s.say} aria-live="polite">
        {done ? shot.say + (full && shot.good ? ' The table is full.' : '') : 'Change the hood and the flywheel until the shot goes in.'}
      </p>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Distance</th>
            <th>Hood</th>
            <th>Flywheel</th>
          </tr>
        </thead>
        <tbody>
          {SPOTS.map((d) => (
            <tr key={d} data-on={d === spot || undefined}>
              <td>{d} m</td>
              <td>{rows[d] ? `${rows[d]![0]}°` : '?'}</td>
              <td>{rows[d] ? `${rows[d]![1]} rad/s` : '?'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}
