import { useState, type ReactNode } from 'react';
import { planMotion, type Limits } from '../model/plant';
import type { Values } from './Bench';

/**
 * The "Step by step" tab, the same in every tuner. You do the tuning, one gain at a time: each starts locked,
 * and getting one right unlocks the next. The profile is tuned along the way: gentle while you find kV and kA,
 * then faster, so feedback gets tuned at the speed that will really run. The words here are shared, so they must be true of every mechanism.
 */
export const PROCESS = {
  start: { title: 'Start from zero', job: 'Every gain starts at `0`, and locked. You’ll unlock them one at a time, so when something changes, you know which number did it.', how: 'Look at the dashed **plan**. It’s what the code wants at every moment. Tuning means getting the solid line onto it.' },
  kG: { title: '`kG`, hold it up', job: 'kG is a steady push that cancels gravity.', how: 'Raise it until the mechanism starts moving by itself, then back off.' },
  kS: { title: '`kS`, beat friction', job: 'kS is the push that cancels friction.', how: 'Raise it until the mechanism just starts to move, then go back one step.' },
  plan: { title: 'The profile, start gentle', job: 'The profile plans the move: how fast to go, and how quickly to get there. From here on, you can change it whenever it helps.', how: 'kV is about **steady speed**, and kA is about **changing speed**, so you need a plan with a clear stretch of each.' },
  kV: { title: '`kV`, match the speed', job: 'kV turns the planned speed into a push, before there’s any error.', how: 'Raise it until the real speed matches the plan while the speed is steady. Ignore the speeding up for now. If you need a longer look, change the profile.' },
  kA: { title: '`kA`, change speed on time', job: 'kA is the extra push for speeding up and slowing down. Heavy things need more.', how: 'Raise it until the mechanism speeds up with the plan, instead of after it.' },
  fast: { title: 'Speed it up', job: 'Feedback has to work at the speed you’ll really run, so get there first. Gains that are calm on a slow move can shake on a fast one.', how: 'Raise the profile’s limits until the motor gets close to its limit line. Leave some room, because feedback needs to push too. If the lines drift apart, go back and fix `kV` or `kA`.' },
  kP: { title: '`kP`, fix what’s left', job: 'kP pushes harder the bigger the error is. It fixes what the first four couldn’t predict.', how: 'Keep doubling it until the mechanism shakes, then come back down until it’s steady.' },
  kD: { title: '`kD`, take out the bounce', job: 'kD pushes against quick changes, like a shock absorber.', how: 'If kP leaves a bounce, raise kD until it’s gone. If there’s no bounce, leave it at `0`.' },
  kI: { title: '`kI`, usually leave it at 0', job: 'kI adds up error over time, and pushes more the longer the error lasts.', how: 'Try raising it to see what it does. Then put it back to `0`.' },
  profile: { title: 'Final check', job: 'Gains and profile depend on each other, so look at them together one last time.', how: 'Switch between the two profile types, and compare the motor graph and how closely the lines match.' },
  window: { title: 'The window, decide what’s close enough', job: 'The gains decide how well it follows. The window decides when that’s good enough to shoot.', how: 'Make it as big as you can while every shot still goes in.' },
} as const;
export type StageId = keyof typeof PROCESS;

export type Way = 'low' | 'right' | 'high';
export type Stage = {
  id: StageId;
  /** This mechanism doesn't need this gain: it stays locked at 0, and this says why instead of how to find it. */
  unused?: string;
  /** What's different about this step on this mechanism. */
  setup?: string;
  /** What else is going on at this step, like fuel going through. */
  base?: Values;
  /** The numbers that count as right, for the value named `of` (the gain itself unless given). Without it, anything goes. */
  good?: [number, number];
  of?: string;
  /** What you see below, at, and above those numbers. Never says what the right number is. */
  /** For a step that isn't about one number: works out how it's doing from all of them. */
  check?: (values: Values) => Way;
  /** The furthest step it has to stay right for. After that it's meant to change. */
  until?: StageId;
  low?: string;
  right: string;
  high?: string;
};

export type Verdict = { stage: Stage; way: Way };
export type Guide = {
  open: boolean;
  setOpen: (open: boolean) => void;
  stages: Stage[];
  /** Which step is showing, and the furthest one unlocked. */
  at: number;
  reached: number;
  go: (to: number) => void;
  /** How the first number that isn't right yet is doing, or this step's if they all are. */
  verdict: Verdict;
  /** The boxes this step is about, to put next to its words. */
  boxes: ReactNode;
  /** Steps about speed show the speed graph right under the first one. */
  speed: boolean;
};

/** Where the walk-through is on one mechanism, and the numbers tuned along the way. */
export function useWalk(stages: Stage[]): { at: number; reached: number; go: (to: number) => void; values: Values; set: (name: string, v: number) => void; reset: () => void } {
  const [walk, setWalk] = useState<{ at: number; reached: number; values: Values }>({ at: 0, reached: 0, values: {} });
  return {
    ...walk,
    go: (to) => setWalk((now) => ({ ...now, at: Math.max(0, Math.min(stages.length - 1, to)), reached: Math.max(now.reached, to) })),
    set: (name, v) => setWalk((now) => ({ ...now, values: { ...now.values, [name]: v } })),
    reset: () => setWalk({ at: 0, reached: 0, values: {} }),
  };
}

export function judge(stages: Stage[], at: number, reached: number, values: Values): Verdict {
  const index = (id: StageId) => stages.findIndex((x) => x.id === id);
  const way = ({ id, of = id, good, check, until }: Stage): Way => {
    if (until && reached > index(until)) return 'right';
    if (check) return check(values);
    return !good ? 'right' : values[of] < good[0] - 1e-9 ? 'low' : values[of] > good[1] + 1e-9 ? 'high' : 'right';
  };
  const stage = stages.slice(0, at + 1).find((x) => way(x) !== 'right') ?? stages[at];
  return { stage, way: way(stage) };
}

export const limitsOf = (values: Values): Limits => ({ velocity: values.speed ?? 0, acceleration: values.acceleration, ...(values.curved && { jerk: values.jerk }) });

/** Whether a plan between positions has enough steady speed to tune kV on (low: too little), and still arrives before the next move (high: it doesn't). */
export const steadyEnough =
  (goal: (t: number) => number, seconds: number) =>
  (values: Values): Way => {
    const plan = planMotion(goal, limitsOf(values), seconds);
    const late = plan.some((x, i) => i > 0 && (i === plan.length - 1 || goal(x.t) !== goal(plan[i - 1].t)) && Math.abs(plan[i - 1].speed) > 1e-6);
    const moving = plan.filter((x) => Math.abs(x.speed) > 1e-6);
    return late ? 'high' : moving.filter((x) => Math.abs(x.acceleration) < 1e-6).length < 0.35 * moving.length ? 'low' : 'right';
  };

/** Whether following the plan takes most of what the motor has, but not all of it. */
export const nearLimit =
  (goal: (t: number) => number, seconds: number, limit: number, of: 'position' | 'velocity' = 'position') =>
  (values: Values): Way => {
    const { kS, kV, kA, kG } = values;
    const most = Math.max(...planMotion(goal, limitsOf(values), seconds, of).map((x) => Math.abs(kG + kS * Math.sign(x.speed) + kV * x.speed + kA * x.acceleration)));
    return most < 0.7 * limit ? 'low' : most > 0.885 * limit ? 'high' : 'right';
  };
