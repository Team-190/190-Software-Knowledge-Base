import { useState, type JSX } from 'react';
import type { Plant } from '../../model/plant';
import type { Values } from '../../simulator/Bench';
import { nearLimit, type Stage } from '../../simulator/guide';
import { useTuning, type Gain, type Tuning } from '../../simulator/Tuning';
import { Choice } from '../Frame';

/**
 * A practice flywheel for the tuners, not Horse's. GompeiLib can hold a flywheel's speed with volts or with
 * torque current (which Horse does), so both tuners offer both. The same wheel, described in each unit.
 */
export type Mode = 'amps' | 'volts';
type Range = { start?: number; max: number; step: number };
type Kind = {
  plant: Plant;
  /** The most the motor can be asked for. */
  limit: number;
  /** Drag while fuel is touching the wheel. */
  steal: number;
  unit: string;
  plot: { label: string; line: string };
  gains: Record<Gain, Range>;
  push: Range;
};
export const WHEEL: Record<Mode, Kind> = {
  volts: {
    plant: { kS: 0.3, stick: 0.5, kV: 0.03, kA: 0.02, lag: 0.04 },
    limit: 12,
    steal: 7,
    unit: 'V',
    plot: { label: 'Motor volts', line: 'Battery limit' },
    gains: { kS: { max: 2, step: 0.1 }, kV: { max: 0.1, step: 0.002 }, kA: { max: 0.1, step: 0.005 }, kG: { max: 3, step: 0.5 }, kP: { max: 4, step: 0.05 }, kI: { max: 2, step: 0.1 }, kD: { max: 0.1, step: 0.005 } },
    push: { max: 8, step: 0.5 },
  },
  amps: {
    plant: { kS: 3, stick: 5, kV: 0.03, kA: 0.2, lag: 0.04 },
    limit: 80,
    steal: 70,
    unit: 'A',
    plot: { label: 'Motor torque current', line: 'Current limit' },
    gains: { kS: { max: 20, step: 0.5 }, kV: { max: 0.2, step: 0.005 }, kA: { max: 1, step: 0.05 }, kG: { max: 20, step: 1 }, kP: { max: 40, step: 0.5 }, kI: { max: 20, step: 1 }, kD: { max: 1, step: 0.1 } },
    push: { max: 80, step: 5 },
  },
};

/** The same walk-through as every tuner, on this wheel. `fuel` is whatever makes fuel go through it. */
export function wheelStages(mode: Mode, fuel: Values, last = true): Stage[] {
  const amps = mode === 'amps';
  const speed: Stage = amps
    ? { id: 'kV', good: [0.01, 0.02], low: 'It gets to the goal, then slowly loses speed.', right: 'It just about holds its speed. In amps kV is tiny, because a spinning wheel only has friction and air to beat.', high: 'It never levels off. In amps, anything extra keeps speeding the wheel up.' }
    : { id: 'kV', good: [0.026, 0.03], low: 'It levels off below the goal.', right: 'It gets close to the goal, but slowly. In volts, kV does most of the work.', high: 'It levels off above the goal.' };
  const push: Stage = amps
    ? { id: 'kA', setup: 'In amps, kA comes before kV. Amps are twist, and twist is what speeds a wheel up. Watch only the ramp for now.', good: [0.18, 0.22], low: 'It can’t keep up with the ramp.', right: 'It follows the ramp almost to the top. Afterward it slowly loses speed, and the next gain fixes that.', high: 'It speeds up faster than the plan, and goes past the goal.' }
    : { id: 'kA', good: [0.018, 0.022], low: 'It’s behind the whole ramp, and takes a long time to catch up.', right: 'It follows the ramp.', high: 'It races ahead of the ramp and goes past the goal.' };
  return [
    { id: 'start', right: 'The plan ramps up to 150 rad/s. The wheel sits still. Unlock the first gain.' },
    { id: 'kG', unused: 'A wheel weighs the same all the way around. There’s nothing to hold up, so kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
    { id: 'kS', good: amps ? [4.5, 5] : [0.4, 0.5], low: 'Nothing turns, and it won’t until you pass friction. Too low looks the same as right, so find where it turns first.', right: 'Still not turning, but right on the edge. Now any extra push will turn it.', high: 'The wheel turns on friction’s share alone. That’s the edge you’re looking for. Go back until it just stops.' },
    { id: 'plan', of: 'acceleration', good: [75, 150], until: amps ? 'kV' : 'kA', low: 'It takes most of the run just to get to the goal. Raise **Max accel** until the plan has a long, flat part.', right: 'A ramp that’s easy to see, then a long flat part. You’ll use the flat part for kV, and the ramp for kA. (Our robots have no ramp. They ask for full speed right away.)', high: 'That’s a steep ramp. Start gentle. You’ll speed it up once the first gains are right.' },
    ...(amps ? [push, speed] : [speed, push]),
    { id: 'fast', check: nearLimit((t) => (t >= 0.3 ? 150 : 0), 5, WHEEL[mode].limit, 'velocity'), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The motor has plenty left. Ask for more.', high: 'The plan alone takes nearly everything the motor has, so there’s nothing left for feedback. Ease off a little.' },
    { id: 'kP', setup: 'Now **fuel** goes through, and each piece steals some speed. No feedforward could know that.', base: fuel, good: amps ? [2, 10] : [0.2, 1], low: 'The next fuel arrives before the wheel is back up to speed, so shots come out slow.', right: 'It’s back at the goal, or very close, before every shot.', high: 'The motor jumps between hard forward and hard reverse, and the speed starts to jitter.' },
    { id: 'kD', setup: 'The same fuel again.', base: fuel, good: amps ? [0, 0.5] : [0, 0.05], right: 'There’s not much bounce to take out, so this wheel does fine with `0`. Try a lot of it and watch the motor.', high: 'The motor jumps back and forth, and the wheel is no better for it. A real speed reading is noisy, which makes this worse.' },
    { id: 'kI', setup: 'The same fuel again.', base: fuel, good: [0, 0], right: 'kP already gets the wheel back in time, so there’s nothing left for kI to fix. Try raising it.', high: 'kP is doing nearly all the work here, so kI only adds a little extra speed after the last shot. With a weak kP it would swing the wheel up and down. Put it back to `0`.' },
    { id: 'profile', right: `The S-curve eases in, so the motor isn’t hit all at once, but the wheel takes a little longer to get there. Raise the limits too, and see where it stops keeping up.${last ? ' That’s the whole process. Now try it on your own in the other tab.' : ''}` },
  ];
}

type Extras = Pick<Parameters<typeof useTuning>[0], 'more' | 'checks'>;
/** Boxes for both ways of controlling the wheel. Each keeps its own numbers while the other is showing. */
export function useWheelTuning(extras: (kind: Kind) => Extras, stages: (mode: Mode) => Stage[], starts?: Record<Mode, Partial<Record<Gain, number>>>): Tuning & { mode: Mode; kind: Kind; picker: JSX.Element } {
  const tab = useState(false);
  const [mode, setMode] = useState<Mode>('amps');
  const options = (m: Mode) => ({
    gains: Object.fromEntries(Object.entries(WHEEL[m].gains).map(([name, range]) => [name, { ...range, start: starts?.[m][name as Gain] }])) as Record<Gain, Range>,
    plan: { acceleration: { start: 200, max: 1000, step: 50 }, jerk: { start: 800, max: 8000, step: 100 }, unit: 'rad' },
    ...extras(WHEEL[m]),
    stages: stages(m),
    rough: { acceleration: 50 },
    tab,
    output: m,
  });
  const both = { volts: useTuning(options('volts')), amps: useTuning(options('amps')) };
  return {
    ...both[mode],
    mode,
    kind: WHEEL[mode],
    picker: <Choice<Mode> label="What the controller asks the motor for" options={[['amps', 'Torque current (amps)'], ['volts', 'Voltage']]} value={mode} set={setMode} />,
  };
}
