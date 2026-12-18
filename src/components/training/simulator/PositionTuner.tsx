import { useMemo, type JSX, type ReactNode } from 'react';
import { simulate, type Plant, type Sample } from '../model/plant';
import Bench, { sampleAt, type Values } from './Bench';
import { nearLimit, steadyEnough, type Stage } from './guide';
import Simulator from './Simulator';
import { motionPlots } from './motionPlots';
import { useTuning, type Gain } from './Tuning';

type Range = { start?: number; max: number; step: number };

/** One made-up mechanism that goes to places, and the numbers that are right for it. */
export type Mechanism = {
  /** What it is, in a sentence: "the elevator". */
  it: string;
  title: string;
  plant: Plant;
  unit: string;
  seconds: number;
  goal: (t: number) => number;
  stops: [number, number];
  /** The bottom and top of the graph. */
  show: [number, number];
  /** How much of kG applies where it is. */
  gravity?: (position: number) => number;
  gains: Record<Gain, Range>;
  plan: { speed: Range; acceleration: Range; jerk: Range };
  rough: { speed: number; acceleration: number };
  /** The numbers that count as right in "Step by step". Without kG, `flat` says why it isn't needed. */
  good: Partial<Record<Gain, [number, number]>>;
  flat?: string;
  /** Something feedforward can't know about. It's what feedback gets tuned on. */
  upset: { label: string; setup: string; plant?: Partial<Plant>; shove?: (t: number) => number; low: string; after: string };
  /** A fast plan to try at the end of "Tune it yourself". */
  fast: { speed: number; acceleration: number };
  /** Anything special about this mechanism's kG. */
  kG?: string;
  /** How many steps to go back once it starts moving by itself: friction's share. */
  back?: number;
  draw: (now: Sample, t: number, upset: boolean) => ReactNode;
  say: (value: number) => string;
};

const mid = ([a, b]: [number, number], step: number) => Number((Math.round((a + b) / 2 / step) * step).toFixed(6));
const big = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The walk-through every position tuner has, in this mechanism's words. */
function stagesFor({ it, goal, seconds, good, flat, upset, kG, back = 2 }: Mechanism): Stage[] {
  const It = big(it);
  const base = { upset: 1 };
  return [
    { id: 'start', right: `The dashed plan moves. ${It} doesn’t. Unlock the first gain.` },
    flat
      ? { id: 'kG', unused: flat, right: 'Nothing to tune here. Unlock the next gain.' }
      : { id: 'kG', setup: kG ?? `Friction helps hold it, so it only moves once kG beats gravity **and** friction. When it does, take friction’s share back off: go back ${back} steps.`, good: good.kG!, low: `${It} doesn’t move. Too low looks the same as right, so keep going until it does.`, right: `Still not moving by itself, but now gravity is canceled, so any extra push will move ${it}.`, high: 'You’re at the edge, or past it. Once it moves by itself, kG is beating gravity and friction together. Go back a little.' },
    { id: 'kS', good: good.kS!, low: 'Nothing happens until you pass friction. Keep going until it creeps, so you know where the edge is.', right: 'Right on the edge. Now any extra push will move it.', high: 'It creeps whenever the plan moves. That’s the edge you’re looking for. Go back until it just stops creeping.' },
    { id: 'plan', check: steadyEnough(goal, seconds), until: 'kA', low: 'Look at the dashed **Planned speed**. It hardly ever holds a steady speed. Lower **Max speed** until the top is flat for a good while.', right: 'The planned speed has a long, flat top. That’s the part to compare when you tune kV.', high: 'Now it’s so slow that it doesn’t arrive before the next move. Speed it up a little.' },
    { id: 'kV', good: good.kV!, low: `${It} is slower than the plan, so it stops short.`, right: 'The steady speeds match. It may still be a little late. The next gain is for that.', high: `${It} is faster than the plan, and runs past the goal.` },
    { id: 'kA', good: good.kA!, low: 'The right top speed, but it’s late getting there.', right: 'It speeds up with the plan, and the two lines nearly match.', high: 'It jumps ahead of the plan, then brakes too hard.' },
    { id: 'fast', check: nearLimit(goal, seconds, 12), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The motor has plenty left. Ask for more.', high: 'The plan alone takes nearly everything the motor has, so there’s nothing left for feedback. Ease off a little.' },
    { id: 'kP', setup: upset.setup, base, good: good.kP!, low: upset.low, right: 'Much closer to the plan now. If it wobbles, the next gain is for that.', high: 'Look at the motor. The push always arrives a little late, so a kP this strong keeps overcorrecting, and it shakes.' },
    { id: 'kD', setup: 'The same trouble again.', base, good: good.kD!, low: 'There’s still a wobble before it settles.', right: 'It settles quickly, without a wobble.', high: 'Look at the motor. Every tiny change gets a hard push now, so it buzzes. That wears out the gearbox.' },
    { id: 'kI', setup: 'The same trouble again. Can kI help?', base, good: [0, 0], right: 'Close, and steady. Try raising kI, and watch it go past the goal.', high: `${upset.after} Put it back to \`0\`.` },
    { id: 'profile', right: `The S-curve eases in, so the motor isn’t hit all at once, but the move can take a little longer. Raise the limits too, and see where ${it} stops keeping up. That’s the whole process. Now try it on your own in the other tab.` },
  ];
}

/** Tune one mechanism that follows a planned move: every gain, the plan itself, and something that goes wrong. */
export default function PositionTuner(m: Mechanism): JSX.Element {
  const { it, title, plant, unit, seconds, goal, stops, show, gravity, gains, plan, rough, good, flat, upset, fast, back = 2, draw, say } = m;
  const stages = useMemo(() => stagesFor(m), []); // eslint-disable-line react-hooks/exhaustive-deps -- a mechanism never changes
  const { values: v, profile, panel, guide, key } = useTuning({ gains, plan: { ...plan, unit }, checks: { upset: upset.label }, stages, rough });
  const on = v.upset === 1;
  const run = useMemo(
    () => simulate({ plant: on ? { ...plant, ...upset.plant } : plant, gains: v, seconds, of: 'position', goal, profile, gravity, stops, shove: on ? upset.shove : undefined }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
    [key],
  );
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: Sample) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      [
        { label: `Where the plan and ${it} are`, min: show[0], max: show[1], height: 140, series: [{ name: 'Plan', unit, goal: true, points: points((x) => x.goal) }, { name: 'Real', unit, points: points((x) => x.value) }] },
        { label: 'Motor volts', min: -13, max: 13, height: 90, series: [{ name: 'Battery limit', goal: true, points: [[0, 12], [seconds, 12]] as [number, number][] }, { name: 'Motor', unit: 'V', points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, profile, unit),
    ];
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps -- a new profile is a new run
  const at = (g: Gain) => mid(good[g]!, gains[g].step);
  const code = (g: Gain) => `\`${g}\` to \`${at(g)}\``;
  return (
    <Simulator
      title={title}
      guide={guide}
      steps={[
        flat
          ? { do: 'Leave `kG` at `0`. Raise `kS` until it just starts to creep, then go back one step.', why: `${flat} kS is the push that cancels friction.` }
          : { do: `Raise \`kG\` until it moves by itself, then go back ${back} steps. Do the same with \`kS\`, going back one.`, why: 'kG is the push that cancels gravity, and kS is the push that cancels friction. Without them, every other gain has to make up for both.' },
        { do: 'Raise `kV` until **Real speed**, under the boxes, gets as high as the dashed **Planned speed**.', why: 'kV turns the planned speed into volts before there’s any error. Too little and it’s slower than its plan, too much and it’s faster.' },
        { do: 'Raise `kA` until it speeds up with the plan, not after it.', why: 'Changing speed takes an extra push, and heavy things need more of it.' },
        { do: `Tick **${upset.label}**. Raise \`kP\` a little at a time, until it shakes. Then come back down.`, why: 'Feedforward can’t know about that. kP can: it pushes harder the bigger the error is. Too strong, and it overcorrects every time.' },
        { do: 'Raise `kD` until the wobble is gone. Then try some `kI`.', why: `kD pushes against quick changes, like a shock absorber. kI adds up error over time. ${upset.after} Most mechanisms leave it at 0.` },
        { do: `Set \`kI\` to \`0\`. Set **Max speed** to \`${fast.speed}\` and **Max accel** to \`${fast.acceleration}\`. Then switch to the **S-curve**.`, why: 'A trapezoid asks for full acceleration all at once, which can take more than the battery’s 12 volts. The S-curve limits **jerk**, how fast acceleration can change, so it’s easier to follow. On a real robot, check kP and kD again after you speed up.' },
      ]}
      example={[`Set ${flat ? '' : `${code('kG')}, `}${code('kS')}, ${code('kV')} and ${code('kA')}: the lines nearly match.`, `Then ${code('kP')} and ${code('kD')} handle the trouble.`, 'These numbers are only right for this made-up mechanism.']}
    >
      <Bench
        wide
        lift={guide.speed}
        seconds={seconds}
        run={key}
        plots={plots}
        more={{
          title: 'Speed, acceleration and jerk, as % of their limits',
          plots: motion,
          note: profile.jerk ? 'The S-curve’s jerk is full one way, zero, or full the other way, so its acceleration ramps.' : 'The trapezoid’s acceleration jumps, so its jerk is a spike that runs off the graph.',
        }}
        say={(t) => say(sampleAt(run, t, seconds).value)}
        draw={(t) => draw(sampleAt(run, t, seconds), t, on)}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
export type { Values };
