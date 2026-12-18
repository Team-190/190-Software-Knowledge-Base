import { useState, type JSX } from 'react';
import type { Limits } from '../model/plant';
import { Check, NumberBox, type Field, type Values } from './Bench';
import { judge, limitsOf, useWalk, type Guide, type Stage } from './guide';
import s from './simulator.module.css';

/** Every gain, in the order you tune them, and what it answers to. The same in every tuner. */
const GAINS = {
  kS: 'friction',
  kV: 'speed',
  kA: 'speeding up',
  kG: 'gravity',
  kP: 'error now',
  kI: 'error added up',
  kD: 'error changing',
} as const;
export type Gain = keyof typeof GAINS;
const FORWARD: Gain[] = ['kS', 'kV', 'kA', 'kG'];
const BACK: Gain[] = ['kP', 'kI', 'kD'];

type Range = { start?: number; max: number; step: number };
type Options = {
  gains: Record<Gain, Range>;
  /** The planned move's limits, and what it's measured in. Something that holds a speed plans a ramp, which has no max speed. */
  plan: { speed?: Range; acceleration: Range; jerk: Range; unit: string };
  /** What the controller asks the motor for. */
  output?: 'volts' | 'amps' | 'turning speed' | 'driving speed';
  /** Anything else this mechanism has, like its goal. */
  more?: Record<string, Field>;
  /** Things to turn on and off. Their values are 0 and 1. */
  checks?: Record<string, string>;
  /** The "Step by step" tab on this mechanism. */
  stages: Stage[];
  /** The profile the walk-through starts with. Not a good one: choosing it is a step. */
  rough: Values;
  /** Which tab is open, when two sets of boxes share the tabs. */
  tab?: [boolean, (open: boolean) => void];
};
export type Tuning = {
  values: Values & Record<Gain, number>;
  /** The planned move's limits. Jerk is only there for a 3rd-order profile. */
  profile: Limits;
  guide: Guide;
  /** Changes whenever anything that affects the run does. */
  key: string;
  panel: JSX.Element;
};

/**
 * The boxes of a tuner: all seven gains, with ranges that suit its mechanism, its profile, and whatever else
 * it has. The walk-through has its own numbers, so looking at it never changes the ones you're working on.
 */
export function useTuning({ gains, plan, output = 'volts', more = {}, checks = {}, stages, rough, tab }: Options): Tuning {
  const limit = (label: string, r: Range, unit: string): Field => ({ label, start: r.start ?? 0, min: r.step, max: r.max, step: r.step, unit });
  const fields: Record<string, Field> = {
    ...Object.fromEntries(Object.entries(gains).map(([name, g]) => [name, { label: name, start: g.start ?? 0, max: g.max, step: g.step, unit: GAINS[name as Gain] }])),
    ...(plan.speed && { speed: limit('Max speed', plan.speed, `${plan.unit}/s`) }),
    acceleration: limit('Max accel', plan.acceleration, `${plan.unit}/s²`),
    jerk: limit('Max jerk', plan.jerk, `${plan.unit}/s³`),
    ...more,
  };
  const own = useState(false);
  const [open, setOpen] = tab ?? own;
  const [mine, setMine] = useState<Values>({});
  const walk = useWalk(stages);
  const stage = stages[walk.at];
  const starts: Values = { ...Object.fromEntries(Object.entries(fields).map(([name, f]) => [name, f.start])), curved: 0, ...Object.fromEntries(Object.keys(checks).map((name) => [name, 0])) };
  // In the walk-through, gains stay as you tuned them. So does the profile. Everything else is set by the step.
  const isGain = (name: string) => name in GAINS;
  const unlocked = (name: string) => (isGain(name) ? stages.slice(0, walk.reached + 1).some((x) => x.id === name && !x.unused) : name in more ? stage.id === 'window' : stages.slice(0, walk.reached + 1).some((x) => x.id === 'plan'));
  const zeros = Object.fromEntries(Object.keys(GAINS).map((name) => [name, 0]));
  const tuned = Object.fromEntries(Object.entries(walk.values).filter(([name]) => unlocked(name)));
  const values = (open ? { ...starts, ...zeros, ...rough, ...stage.base, ...tuned } : { ...starts, ...mine }) as Values & Record<Gain, number>;
  const set = (name: string, v: number) => (open ? walk.set(name, v) : setMine((all) => ({ ...all, [name]: v })));
  const box = (name: string) => <NumberBox key={name} field={fields[name]} value={values[name]} set={(v) => set(name, v)} now={open && (stage.of ?? stage.id) === name} locked={open && !unlocked(name)} />;
  const limits = (
    <>
      <select aria-label="Profile" disabled={open && !unlocked('curved')} value={values.curved ? '3' : '2'} onChange={(e) => set('curved', e.target.value === '3' ? 1 : 0)}>
        <option value="2">{plan.speed ? '2nd order (trapezoid)' : 'Straight ramp'}</option>
        <option value="3">{plan.speed ? '3rd order (S-curve)' : 'S-curve, limits jerk'}</option>
      </select>
      {plan.speed && box('speed')}
      {box('acceleration')}
      {values.curved ? box('jerk') : null}
    </>
  );
  const about = stage.of ?? stage.id;
  const guide: Guide = { open, setOpen, stages, at: walk.at, reached: walk.reached, go: walk.go, verdict: judge(stages, walk.at, walk.reached, values), speed: open && ['plan', 'kV', 'kA'].includes(stage.id), boxes: ['plan', 'fast', 'profile'].includes(stage.id) ? limits : about in fields ? box(about) : null };
  return {
    values,
    profile: limitsOf(values),
    guide,
    key: JSON.stringify([output, open && walk.at, values]),
    panel: (
      <div className={s.tuning}>
        <fieldset className={s.group}>
          <legend>Feedforward: predicts the {output}</legend>
          {FORWARD.map(box)}
        </fieldset>
        <fieldset className={s.group}>
          <legend>Feedback: fixes what’s left</legend>
          {BACK.map(box)}
        </fieldset>
        <fieldset className={`${s.group} ${s.limits}`}>
          <legend>{plan.speed ? 'Profile: plans the move' : 'Profile: plans the speed-up'}</legend>
          {limits}
        </fieldset>
        <div className={`${s.group} ${s.limits}`}>
          {(!open || stage.id === 'window') && Object.keys(more).map(box)}
          {!open && Object.entries(checks).map(([name, label]) => (
            <Check key={name} label={label} on={values[name] === 1} set={(on) => set(name, on ? 1 : 0)} />
          ))}
          <button type="button" onClick={() => (open ? walk.reset() : setMine({}))}>
            {open ? 'Start over' : 'Put everything back'}
          </button>
        </div>
      </div>
    ),
  };
}
