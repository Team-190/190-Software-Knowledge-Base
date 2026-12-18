import { useMemo, type JSX } from 'react';
import { GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { nearLimit, steadyEnough, type Stage } from '../../simulator/guide';
import { motionPlots } from '../../simulator/motionPlots';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { useTuning } from '../../simulator/Tuning';

// A practice robot sliding sideways along a reef face. The controller asks for a speed, and the drive takes a moment to get there.
// The same robot as Horse's turn tuner, in meters instead of degrees: 100° of turning is 1 m of sliding.
const ROBOT = { kS: 0.1, stick: 0.12, kV: 1, kA: 0.15, lag: 0.045 };
const LIMIT = 3.6;
const SECONDS = 5;
const HIT: [number, number] = [1.6, 1.8];
const goal = (t: number) => (t < 0.3 ? 0 : t < 2.8 ? 0.9 : 0.57);
const HITS = { hit: 1 };
const STAGES: Stage[] = [
  { id: 'start', right: 'The plan slides to the left post, then over to the right one. The robot doesn’t move at all. Unlock the first gain.' },
  { id: 'kG', unused: 'Gravity doesn’t push a robot along a flat floor, so kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
  { id: 'kS', good: [0.11, 0.12], low: 'Nothing moves, and it won’t until you pass friction. Too low looks the same as right, so find where it turns first.', right: 'Still not moving, but right on the edge. Now any extra push will move it.', high: 'It creeps whenever the plan is moving. That’s the edge you’re looking for. Go back until it just stops.' },
  { id: 'plan', check: steadyEnough(goal, SECONDS), until: 'kA', low: 'Look at the dashed **Planned speed**. It never holds a speed for long. Lower **Max speed** until the top is flat for a good while.', right: 'The planned speed has a long, flat top. That’s the part to compare when you tune kV.', high: 'Now it’s so slow that it doesn’t arrive before the next turn. Speed it up a little.' },
  { id: 'kV', good: [0.9, 1.1], low: 'It slides slower than the plan, so it stops short.', right: 'It slides about as far as the plan, but late. This controller’s output is already a speed, so it makes sense that kV is close to 1.', high: 'It slides faster than the plan, and goes too far.' },
  { id: 'kA', good: [0.1, 0.2], low: 'It’s late to every move. A robot takes a moment to get going.', right: 'It starts with the plan, and the two lines nearly match.', high: 'It jumps ahead of the plan at the start of each move.' },
  { id: 'fast', check: nearLimit(goal, SECONDS, LIMIT), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The drive can go much faster than this. Ask for more.', high: 'The plan alone asks for nearly all the speed there is, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now another robot **bumps it** sideways. No feedforward could know that was coming.', base: HITS, good: [3, 8], low: 'After the bump, it takes forever to get back.', right: 'It gets back quickly, but may swing past a little. The next gain helps with that.', high: 'It overcorrects. After the bump it slides from side to side instead of settling.' },
  { id: 'kD', setup: 'The same bump again.', base: HITS, good: [0.2, 0.8], low: 'It slides past the post after the bump. A little kD calms that down.', right: 'It comes back with less of a wobble.', high: 'The output graph is getting jumpy. Every small change gets a hard push.' },
  { id: 'kI', setup: 'The same bump again.', base: HITS, good: [0, 0], right: 'It comes back by itself. Try raising kI, and watch what happens after the bump.', high: 'It adds up error during the bump, then slides too far the other way. Put it back to `0`.' },
  { id: 'profile', right: 'The S-curve eases in, so the robot doesn’t jerk, but the move can take a little longer. Raise the limits too, and see where the robot stops keeping up. That’s the whole process. Now try it on your own in the other tab.' },
];

/** Tune the robot sliding onto a reef post, and getting bumped on the way. */
export function AlignTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key } = useTuning({
    gains: { kS: { max: 0.4, step: 0.01 }, kV: { max: 2, step: 0.1 }, kA: { max: 0.6, step: 0.05 }, kG: { max: 0.4, step: 0.01 }, kP: { max: 30, step: 0.5 }, kI: { max: 30, step: 1 }, kD: { max: 3, step: 0.1 } },
    plan: { speed: { start: 0.8, max: 4, step: 0.1 }, acceleration: { start: 3, max: 20, step: 0.5 }, jerk: { start: 40, max: 400, step: 10 }, unit: 'm' },
    output: 'driving speed',
    checks: { hit: 'Get bumped by a robot' },
    stages: STAGES,
    rough: { speed: 1.8, acceleration: 3 },
  });
  const hit = v.hit === 1;
  const run = useMemo(
    () => simulate({ plant: ROBOT, limit: LIMIT, gains: v, seconds: SECONDS, of: 'position', goal, profile, shove: (t) => (hit && t >= HIT[0] && t < HIT[1] ? 2 : 0) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
    [key],
  );
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      [
        { label: 'Where the plan and the robot are along the reef', min: -0.2, max: 1.2, height: 140, series: [{ name: 'Plan', unit: 'm', goal: true, points: points((x) => x.goal) }, { name: 'Robot', unit: 'm', points: points((x) => x.value) }] },
        { label: 'Sideways speed the controller asks for', min: -3.9, max: 3.9, height: 90, series: [{ name: 'Fastest the drive can go', goal: true, points: [[0, LIMIT], [SECONDS, LIMIT]] as [number, number][] }, { name: 'Output', unit: 'm/s', points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, profile, 'm'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile is a new run
  }, [run]);
  return (
    <Simulator
      title="Tune a practice robot sliding onto a post"
      guide={guide}
      steps={[
        { do: 'Raise `kS` until the robot just starts to creep, then go back one step.', why: 'kS covers friction. A robot’s tires grip the carpet, so a very small speed does nothing at all.' },
        { do: 'Raise `kV` until the robot slides as far as the plan.', why: 'The output here is a speed, and kV turns the planned speed into an output. They’re the same thing, so kV should be close to 1.' },
        { do: 'Raise `kA` until the robot isn’t late. Leave `kG` at `0`.', why: 'A heavy robot takes a moment to get up to speed. kA asks for extra at the start of a move. There’s no gravity to fight, so kG has no job.' },
        { do: 'Tick **Get bumped by a robot**. Try `kP` at `1`, then `6`, then `25`.', why: 'At 1 it takes forever to get back. At 25 the drive can’t react as fast as the controller changes its mind, so the robot wobbles.' },
        { do: 'Set `kP` to `6`, and raise `kD` to `0.4`.', why: 'kD pushes against quick changes, so there’s less of a wobble after the bump.' },
        { do: 'Try `kI` at `10`, then put it back to `0`.', why: 'It adds up error during the bump, then slides too far the other way.' },
        { do: 'Set `kS`, `kV` and `kA` to `0`, and compare.', why: 'The team’s align controllers only have kP and kD. It still gets there, but it’s always behind its plan, because kP needs some error before it pushes at all.' },
        { do: 'Put them back. Set **Max speed** to `2` and **Max accel** to `6`, then try the **S-curve**.', why: 'A faster plan leaves less room for feedback. The S-curve takes slightly longer, but the robot doesn’t jerk.' },
      ]}
      example={['`kS` `0.13` creeps, so use `0.12`.', '`kV` `1` and `kA` `0.15` match the plan.', '`kG` and `kI` stay at `0`.', '`kP` `6` with `kD` `0.4` recovers from the bump.']}
    >
      <Bench
        wide
        lift={guide.speed}
        seconds={SECONDS}
        run={key}
        plots={plots}
        more={{
          title: 'Speed, acceleration and jerk, as % of their limits',
          plots: motion,
          note: profile.jerk ? 'The S-curve’s acceleration ramps up and down, so jerk stays inside its limit.' : 'The trapezoid’s acceleration jumps, so its jerk is a spike that runs off the graph.',
        }}
        say={(t) => `${sampleAt(run, t, SECONDS).value.toFixed(2)} m along the reef`}
        draw={(t) => {
          const now = sampleAt(run, t, SECONDS);
          const X = (m: number) => 60 + m * 220;
          return (
            <svg viewBox="0 0 330 120" className={sim.scene} role="img" aria-label="The practice robot from above, beside a reef face with two posts, sliding sideways. A dashed outline shows where the plan is.">
              <rect x="20" y="14" width="290" height="14" rx="3" fill="#34373d" />
              {[0.57, 0.9].map((p) => (
                <circle key={p} cx={X(p)} cy={30} r="6" fill={Math.abs(goal(t) - p) < 0.01 ? GREEN : INK} />
              ))}
              <rect x={X(now.goal) - 26} y={44} width="52" height="52" rx="5" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 4" />
              <RobotTop x={X(now.value)} y={70} heading={90} size={26} />
              {hit && t >= HIT[0] && t < HIT[1] + 0.15 && <Text x={X(now.value) - 34} y={70} text="bump!" end bold color={ORANGE} />}
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
