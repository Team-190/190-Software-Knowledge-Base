import { useState, type JSX, type ReactNode } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Frame, Say, useFrames } from '../Frame';
import { deg, HalfField, HUB, line, mx, my } from '../horse/map';
import s from '../lessons.module.css';
import { when, type Timed } from './routes';

export type Step = { name: string; /** How long it takes. A route knows that by itself. */ long?: number; route?: Timed; say: string; /** Shooting at the hub while standing still. */ shoots?: boolean };

/** The same clock for every visual with a robot on a route: play, pause, and drag. */
export function useClock(total: number): { t: number; set: (t: number) => void; bar: JSX.Element; box: ReturnType<typeof useFrames> } {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const now = Math.min(t, total);
  const box = useFrames((dt) => {
    if (!playing) return;
    if (now + dt >= total) setPlaying(false);
    setT(Math.min(total, now + dt));
  });
  const set = (v: number) => {
    setPlaying(false);
    setT(v);
  };
  const bar = (
    <label className={s.slide}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          if (now >= total) setT(0);
          setPlaying(!playing);
        }}
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      <input type="range" min={0} max={total} step={0.1} value={now} onChange={(e) => set(Number(e.target.value))} aria-label="Time" aria-valuetext={`${now.toFixed(1)} seconds`} />
      <span className={s.reading}>{now.toFixed(1)} s</span>
    </label>
  );
  return { t: now, set, bar, box };
}

/** A whole auto on the blue half of the field, one step after another. `colors` picks out named commands on the paths. */
export function Trip({ steps, label, colors = {}, names, top, children, marks = [] }: { steps: Step[]; label: string; /** A color for each named command worth seeing. */ colors?: Record<string, string>; /** What the colors mean. */ names?: string; /** Above the field. */ top?: ReactNode; children?: ReactNode; /** Seconds into the auto where something else happens. */ marks?: { at: number; text: string; say?: string }[] }): JSX.Element {
  const longs = steps.map((x) => x.long ?? x.route!.seconds);
  const starts = longs.map((_, i) => longs.slice(0, i).reduce((sum, x) => sum + x, 0));
  const total = starts.at(-1)! + longs.at(-1)!;
  const { t, bar, box } = useClock(total);
  const i = starts.filter((x) => t >= x - 1e-9).length - 1;
  const now = steps[i];
  const inside = t - starts[i];
  // Standing still means being at the end of the last route, or the start of the first.
  const before = steps.slice(0, i).filter((x) => x.route).at(-1)?.route;
  const route = now.route ?? before ?? steps.find((x) => x.route)!.route!;
  const robot = now.route ? when(route, (inside * route.seconds) / longs[i]) : before ? before.points.at(-1)! : route.points[0];
  const on = now.route?.events.filter((e) => robot.far >= e.from && robot.far <= Math.max(e.to, e.from + 0.5)).at(-1);
  const X = (v: number) => 5 + (v / total) * 320;
  const mark = marks.filter((m) => m.say && t >= m.at && t < m.at + 1.6).at(-1);
  return (
    <Frame box={box}>
      {top}
      <HalfField aria-label={label}>
        {steps.map(
          (x, k) =>
            x.route && (
              <g key={k} fill="none" strokeWidth="3" strokeLinejoin="round" opacity={x.route === route ? 1 : 0.3}>
                <path d={line(x.route.points)} stroke={BLUE} />
                {x.route.events.map((e) => colors[e.name] && e.to > e.from && <path key={`${e.name}${e.from}`} d={line(x.route!.points.filter((p) => p.far >= e.from && p.far <= e.to))} stroke={colors[e.name]} strokeWidth="5" />)}
              </g>
            ),
        )}
        {now.shoots && <path d={`M${mx(robot.x)} ${my(robot.y)}L${mx(HUB.x)} ${my(HUB.y)}`} stroke={GREEN} strokeWidth="2.5" strokeDasharray="3 7" strokeLinecap="round" />}
        <RobotTop x={mx(robot.x)} y={my(robot.y)} heading={deg(robot.heading)} size={14} />
        {names && <Text x={14} y={300} text={names} />}
        {on && <Text x={14} y={18} text={on.name} bold color={colors[on.name] ?? '#fff'} />}
      </HalfField>
      <svg viewBox="0 0 330 44" className={s.art} role="img" aria-label={`Step ${i + 1} of ${steps.length}: ${now.name}`}>
        {steps.map((x, k) => (
          <g key={k}>
            <rect x={X(starts[k]) + 1} y="2" width={Math.max(1, X(starts[k] + longs[k]) - X(starts[k]) - 2)} height="24" rx="3" fill={k === i ? (x.shoots ? '#1f7a53' : '#1c5cab') : '#34373d'} stroke={k === i ? '#fff' : 'none'} />
            {((longs[k] / total) * 320) > x.name.length * 7 + 4 && <Text x={(X(starts[k]) + X(starts[k] + longs[k])) / 2} y={18.5} text={x.name} middle color={k === i ? '#fff' : INK} />}
          </g>
        ))}
        {marks.map((m) => (
          <g key={m.at}>
            <path d={`M${X(m.at)} 0V30`} stroke={GREEN} strokeWidth="2.5" />
            <Text x={X(m.at)} y={42} text={m.text} middle color="#9be3c0" />
          </g>
        ))}
        <path d={`M${X(t)} 0V30`} stroke={ORANGE} strokeWidth="2.5" />
        <Text x={5} y={42} text={now.name} color={INK} />
        {!marks.length && <Text x={325} y={42} text={`about ${total.toFixed(0)} s`} end color={DIM} />}
      </svg>
      {bar}
      {children}
      <Say>{mark?.say ?? now.say}</Say>
    </Frame>
  );
}

/** Two routes driven at the same moment, to see what's different about them. */
export function SideBySide({ a, b, names, label, end, start }: { a: Timed; b: Timed; names: [string, string]; label: string; /** What to say before and after. */ start: string; end: string }): JSX.Element {
  const total = Math.max(a.seconds, b.seconds);
  const { t, bar, box } = useClock(total);
  const [one, two] = [when(a, t), when(b, t)];
  const far = (r: Timed) => Math.min(...r.points.filter((p) => p.x > 7).map((p) => p.y)).toFixed(1);
  return (
    <Frame box={box}>
      <HalfField aria-label={label}>
        <path d={line(a.points)} fill="none" stroke={BLUE} strokeWidth="3" />
        <path d={line(b.points)} fill="none" stroke={ORANGE} strokeWidth="3" strokeDasharray="6 5" />
        <RobotTop x={mx(two.x)} y={my(two.y)} heading={deg(two.heading)} size={14} ghost />
        <RobotTop x={mx(one.x)} y={my(one.y)} heading={deg(one.heading)} size={14} />
      </HalfField>
      <table className={s.table}>
        <tbody>
          <tr>
            <th scope="col" aria-label="Route" />
            <th scope="col">time</th>
            <th scope="col">goes down to</th>
          </tr>
          {[a, b].map((r, i) => (
            <tr key={names[i]}>
              <th scope="row" style={{ color: i ? '#ffb59a' : '#86b6ef' }}>
                {names[i].replace(' ', '\u00a0')}
              </th>
              <td>{r.seconds.toFixed(1)} s</td>
              <td>y = {far(r)} m</td>
            </tr>
          ))}
        </tbody>
      </table>
      {bar}
      <Say>{t > total - 0.1 ? end : start}</Say>
    </Frame>
  );
}
