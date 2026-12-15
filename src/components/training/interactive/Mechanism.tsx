import { useMemo, useState, type JSX } from 'react';
import Graph from '../../graph/Graph';
import { simulate, type Gains, type Plant } from './model/plant';
import { Controls, Note, Slider, Stat, Stats, Toggle } from './ui';

type Knob = 'kS' | 'kV' | 'kP' | 'kI' | 'kD';
type Props = {
  of?: 'velocity' | 'position';
  /** [seconds, goal] steps. */
  goals: [number, number][];
  unit: string;
  seconds?: number;
  plant?: Plant;
  /** Gains the reader can change: start, max, step. */
  knobs?: Partial<Record<Knob, { start: number; max: number; step: number }>>;
  /** Gains that are just there. */
  gains?: Gains;
  /** A slider for how heavy the mechanism is. */
  inertia?: boolean;
  /** Something that slows it down for a while. */
  jam?: { label: string; from: number; to: number; volts: number; on?: boolean; repeat?: number };
  /** Extra volts while it's loaded and has fallen this far behind. */
  boost?: { label: string; volts: number; below: number; whenLoaded?: boolean };
  profile?: { velocity: number; acceleration: number };
  /** The controller is off between these times, and the mechanism gets turned by hand. */
  off?: { from: number; to: number; hand: number; label: string };
  /** How close counts as ready: a slider up to this much. */
  ready?: { start: number; max: number; label?: string };
};

const PLANT: Plant = { kS: 0.4, kV: 0.05, kA: 0.02 };

const goalAt = (goals: [number, number][], t: number): number => goals.filter((g) => t >= g[0] - 1e-9).at(-1)?.[1] ?? 0;

export default function Mechanism(p: Props): JSX.Element {
  const { of = 'velocity', goals, unit, seconds = 4, plant = PLANT, knobs = {}, gains = {}, jam, boost, profile, off, ready } = p;
  const [turn, setTurn] = useState<Record<string, number>>(() => Object.fromEntries(Object.entries(knobs).map(([k, v]) => [k, v.start])));
  const [heavy, setHeavy] = useState(1);
  const [jammed, setJammed] = useState(jam?.on ?? false);
  const [boosted, setBoosted] = useState(false);
  const [resets, setResets] = useState(false);
  const [within, setWithin] = useState(ready?.start ?? 0);

  const run = useMemo(() => {
    const loads = !jam || !jammed ? [] : jam.repeat ? Array.from({ length: Math.floor((jam.to - jam.from) / jam.repeat) }, (_, i) => ({ from: jam.from + i * jam.repeat!, to: jam.from + i * jam.repeat! + 0.06, volts: jam.volts })) : [jam];
    const fed = (t: number) => !!jam && jammed && t >= jam.from && t < jam.to;
    return simulate({
      plant: { ...plant, kA: plant.kA * heavy },
      gains: { ...gains, ...turn },
      seconds,
      of,
      goal: (t) => goalAt(goals, t),
      loads,
      boost: boost && boosted ? ({ t, goal, velocity }) => (goal - velocity > boost.below && (!boost.whenLoaded || fed(t)) ? boost.volts : 0) : undefined,
      profile,
      on: off && ((t) => t < off.from || t >= off.to),
      hand: off && (() => off.hand),
      resets,
    });
  }, [turn, heavy, jammed, boosted, resets, of, goals, seconds, plant, gains, jam, boost, profile, off]);

  const last = run.at(-1)!;
  const goal = goals.at(-1)!;
  // Ready: close to what was asked for, and it stays in the same units as the graph.
  const asked = (t: number) => goalAt(goals, t);
  const flags = ready ? run.map((x) => [x.t, Math.abs(x.value - asked(x.t)) <= within] as [number, boolean]) : [];
  const first = flags.find((f) => f[0] >= goal[0] && f[1]);
  const flips = flags.filter((f, i) => i > 0 && f[0] > goal[0] && f[1] !== flags[i - 1][1]).length;
  const since = run.filter((x) => x.t >= goal[0]);
  const over = Math.max(...since.map((x) => Math.sign(goal[1] - (since[0].value || 0) || 1) * (x.value - goal[1])));
  const peak = Math.max(...goals.map((g) => Math.abs(g[1])));
  const floor = Math.min(0, ...goals.map((g) => g[1]));

  return (
    <>
      <Graph
        label={`Goal and measured ${of} over ${seconds} seconds. It ends at ${last.value.toFixed(0)} ${unit}; the goal is ${goal[1]} ${unit}.`}
        seconds={seconds}
        min={floor ? floor * 1.4 : 0}
        max={peak * 1.4}
        height={190}
        series={[
          { name: 'Goal', unit, goal: true, points: run.map((x) => [x.t, asked(x.t)]) },
          ...(profile ? [{ name: 'Plan', unit, points: run.map((x) => [x.t, x.goal] as [number, number]) }] : []),
          { name: of === 'velocity' ? 'Speed' : 'Position', unit, points: run.map((x) => [x.t, x.value]) },
        ]}
        bands={ready ? [{ name: 'ready', points: flags }] : off ? [{ name: 'Controller', points: run.map((x) => [x.t, x.t < off.from || x.t >= off.to ? 'on' : off.label]) }] : []}
      />
      <Controls>
        {Object.entries(knobs).map(([k, v]) => (
          <Slider key={k} label={k} value={turn[k]} set={(x) => setTurn({ ...turn, [k]: x })} min={0} max={v.max} step={v.step} />
        ))}
        {p.inertia && <Slider label="How heavy" value={heavy} set={setHeavy} min={0.5} max={10} step={0.5} show={(v) => `${v}×`} />}
        {ready && <Slider label={ready.label ?? 'Close enough'} value={within} set={setWithin} min={0} max={ready.max} step={ready.max / 50} show={(v) => `± ${v.toFixed(1)}`} unit={unit} />}
        {jam && <Toggle label={jam.label} on={jammed} set={setJammed} />}
        {boost && <Toggle label={boost.label} on={boosted} set={setBoosted} />}
        {off && <Toggle label="Reset the controller when it turns back on" on={resets} set={setResets} />}
      </Controls>
      <Stats>
        <Stat label="Ends at" value={`${last.value.toFixed(1)} ${unit}`} />
        {!ready && <Stat label="Misses the goal by" value={`${Math.abs(goal[1] - last.value).toFixed(1)} ${unit}`} />}
        {!ready && <Stat label="Overshoots by" value={`${Math.max(0, over).toFixed(1)} ${unit}`} />}
        {ready && <Stat label="Ready after" value={first ? `${(first[0] - goal[0]).toFixed(2)} s` : 'never'} />}
        {ready && <Stat label="Changes its mind" value={`${flips <= 1 ? 0 : flips - 1} times`} />}
      </Stats>
      {run.some((x) => Math.abs(x.volts) >= 11.99) && <Note>The motor hit 12 V, all the battery has, for part of this.</Note>}
    </>
  );
}
