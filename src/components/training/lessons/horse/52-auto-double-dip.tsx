import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { along, deg, HalfField, line, mirrored, mx, my, PATHS, type Route } from './map';

const PACE = 2.3; // meters per second, about what these paths average

/** The whole auto on the field: its two real paths, and what the robot does between them. */
export function TwoTrips(): JSX.Element {
  const [second, setSecond] = useState<'CHEESY' | 'OUTLIERS'>('CHEESY');
  const [mirror, setMirror] = useState(false);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const side = (r: Route) => (mirror ? mirrored(r) : r);
  const [one, two] = [side(PATHS.DOUBLE_DIP_1), side(PATHS[`DOUBLE_DIP_2_${second}`])];
  const steps = [
    { name: 'Set up', long: 0.6, say: 'Intake out, wheel already spinning, and tell the code where it starts.' },
    { name: 'Path 1', long: one.length / PACE, route: one, say: '' },
    { name: 'Score', long: 4, say: 'Stop, then aim and shoot until the time is up.' },
    { name: 'Set up', long: 0.6, say: 'Scoring stopped the wheel and squished the intake. Both need to be set up again.' },
    { name: 'Path 2', long: two.length / PACE, route: two, say: '' },
    { name: 'Score', long: 5, say: 'The same again. Then stop the shooter for good.' },
  ];
  const total = steps.reduce((sum, x) => sum + x.long, 0);
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((sum, x) => sum + x.long, 0));
  const i = starts.filter((x) => t >= x - 1e-9).length - 1;
  const now = steps[i];
  const part = Math.min(1, (t - starts[i]) / now.long);
  const route = i < 3 ? one : two;
  const far = now.route ? part * route.length : i === 0 || i === 3 ? 0 : route.length;
  const robot = along(route, far);
  const pick = route.events.find((e) => e.name === 'INTAKE')!;
  const collecting = now.route && far >= pick.from && far <= pick.to;
  const scoring = now.name === 'Score';
  const box = useFrames((dt) => {
    if (!playing) return;
    if (t + dt >= total) setPlaying(false);
    setT(Math.min(total, t + dt));
  });
  const X = (v: number) => 5 + (v / total) * 320;
  const piece = (r: Route, lit: boolean) => {
    const e = r.events.find((x) => x.name === 'INTAKE')!;
    return (
      <g opacity={lit ? 1 : 0.25} fill="none" strokeWidth="3" strokeLinejoin="round">
        <path d={line(r.points)} stroke={BLUE} />
        <path d={line(r.points.filter((p) => p.far >= e.from && p.far <= e.to))} stroke={FUEL} strokeWidth="5" />
      </g>
    );
  };
  return (
    <Frame box={box}>
      <div className={s.controls}>
        <Choice<'CHEESY' | 'OUTLIERS'> label="Second path" options={[['CHEESY', 'Cheesy'], ['OUTLIERS', 'Outliers']]} value={second} set={setSecond} />
        <Check label="Mirrored" on={mirror} set={setMirror} />
      </div>
      <HalfField aria-label="Horse's double-dip paths on the blue half of the field. The robot drives out, collects fuel, comes back and scores, then does it again on a second path.">
        {piece(two, i >= 3)}
        {piece(one, i < 3)}
        {scoring && <path d={`M${mx(robot.x)} ${my(robot.y)}L${mx(4.61)} ${my(4.02)}`} stroke={GREEN} strokeWidth="2.5" strokeDasharray="3 7" strokeLinecap="round" />}
        <RobotTop x={mx(robot.x)} y={my(robot.y)} heading={scoring ? deg(Math.atan2(4.02 - robot.y, 4.61 - robot.x)) + 180 : deg(robot.heading)} size={14} />
        <Text x={14} y={mirror ? 18 : 300} text="yellow: rollers collecting" color={FUEL} />
      </HalfField>
      <svg viewBox="0 0 330 44" className={s.art} role="img" aria-label={`Step ${i + 1} of 6: ${now.name}`}>
        {steps.map((x, k) => (
          <g key={k}>
            <rect x={X(starts[k]) + 1} y="2" width={X(starts[k] + x.long) - X(starts[k]) - 2} height="24" rx="3" fill={k === i ? (x.name === 'Score' ? '#1f7a53' : '#1c5cab') : '#34373d'} stroke={k === i ? '#fff' : 'none'} />
            {x.long > 1 && <Text x={(X(starts[k]) + X(starts[k] + x.long)) / 2} y={18.5} text={x.name} middle color={k === i ? '#fff' : INK} />}
          </g>
        ))}
        <path d={`M${X(t)} 0V30`} stroke={ORANGE} strokeWidth="2.5" />
        <Text x={5} y={42} text={now.name} color={INK} />
        <Text x={325} y={42} text={`about ${total.toFixed(0)} s`} end color={DIM} />
      </svg>
      <label className={s.slide}>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            if (t >= total) setT(0);
            setPlaying(!playing);
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min={0}
          max={total}
          step={0.1}
          value={t}
          onChange={(e) => {
            setPlaying(false);
            setT(Number(e.target.value));
          }}
          aria-label="Time"
          aria-valuetext={`${t.toFixed(1)} seconds, ${now.name}`}
        />
        <span className={s.reading}>{t.toFixed(1)} s</span>
      </label>
      <p className={s.say} aria-live="polite">
        {now.say || (collecting ? 'The path itself turns the rollers on here, with a named command. You’ll set those up in the next lesson.' : 'Driving a path from PathPlanner. Nothing else in this step.')}
      </p>
    </Frame>
  );
}
