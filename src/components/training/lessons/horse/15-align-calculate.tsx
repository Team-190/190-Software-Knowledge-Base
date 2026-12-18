import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { nearLimit, steadyEnough, type Stage } from '../../simulator/guide';
import { motionPlots } from '../../simulator/motionPlots';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { useTuning } from '../../simulator/Tuning';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';
import { useGrip } from './drive';

const rad = (d: number) => (d * Math.PI) / 180;
const [CX, CY, R] = [118, 118, 82];
const on = (d: number, r = R): [number, number] => [CX + r * Math.cos(rad(d)), CY - r * Math.sin(rad(d))];
const GOAL = 100;
const HALFWAY = 45;
const CLOSE = 8;
type Plan = 'moving' | 'finished';

/** Being on the plan isn't being done: the helper rests only when the plan has finished and the robot is there too. */
export function PlanOrGoal(): JSX.Element {
  const [at, setAt] = useState(15);
  const [state, setState] = useState<Plan>('moving');
  const plan = state === 'finished' ? GOAL : HALFWAY;
  const put = (d: number) => setAt(Math.max(-30, Math.min(130, Math.round(d))));
  const grip = useGrip((x, y) => put((Math.atan2(CY - y, x - CX) * 180) / Math.PI));
  const onPlan = Math.abs(at - plan) < CLOSE;
  const done = onPlan && plan === GOAL;
  const wedge = [on(plan - CLOSE), on(plan + CLOSE)];
  const mark = (d: number, color: string, text: string, dashed?: boolean) => (
    <g>
      <path d={`M${CX} ${CY}L${on(d, R + 6).join(' ')}`} stroke={color} strokeWidth="2.5" strokeDasharray={dashed ? '5 5' : undefined} />
      <Text x={on(d, R + 14)[0]} y={on(d, R + 14)[1] + 2} text={text} bold color={color} middle={d > 80} />
    </g>
  );
  const branch = (y: number, lit: boolean, title: string, a: string, b: string) => (
    <g opacity={lit ? 1 : 0.4}>
      <rect x="4" y={y} width="322" height="44" rx="7" fill={lit ? '#1c3f6b' : '#26282c'} stroke={lit ? BLUE : DIM} strokeWidth={lit ? 3 : 2} />
      <Text x={14} y={y + 27} text={title} bold color="#fff" />
      <Text x={120} y={y + 19} text={a} />
      <Text x={120} y={y + 35} text={b} />
    </g>
  );
  return (
    <Frame>
      <Choice<Plan>
        label="The plan"
        options={[
          ['moving', 'Still moving'],
          ['finished', 'Finished'],
        ]}
        value={state}
        set={setState}
      />
      <svg viewBox="0 0 330 312" className={s.art} role="img" aria-label="The robot from above, turning toward a goal at 100 degrees. The setpoint is the plan's spot right now: 45 degrees while the plan is moving, and the goal once it has finished. The helper uses the controller's output until the plan has finished and the robot is at the goal. Then it outputs zero.">
        <circle cx={CX} cy={CY} r={R} fill="#26282c" stroke={DIM} strokeWidth="2" />
        <path d={`M${CX} ${CY}L${wedge[0].join(' ')}A${R} ${R} 0 0 0 ${wedge[1].join(' ')}Z`} fill={plan === GOAL ? GREEN : ORANGE} opacity="0.35" />
        {mark(GOAL, GREEN, plan === GOAL ? 'goal and setpoint' : 'goal')}
        {plan !== GOAL && mark(plan, ORANGE, 'setpoint', true)}
        <RobotTop x={CX} y={CY} heading={at} size={20} />
        <g
          {...grip}
          tabIndex={0}
          role="slider"
          aria-label="Which way the robot faces"
          aria-valuemin={-30}
          aria-valuemax={130}
          aria-valuenow={at}
          aria-valuetext={`${at} degrees`}
          onKeyDown={(e) => {
            const by = { ArrowLeft: 5, ArrowUp: 5, ArrowRight: -5, ArrowDown: -5 }[e.key];
            if (!by) return;
            e.preventDefault();
            put(at + by);
          }}
        >
          <path d={`M${on(at, 27).join(' ')}L${on(at, R).join(' ')}`} stroke={BLUE} strokeWidth="3" />
          <circle cx={on(at)[0]} cy={on(at)[1]} r="22" fill="transparent" />
          <circle cx={on(at)[0]} cy={on(at)[1]} r="9" fill={BLUE} stroke="#fff" strokeWidth="2" />
        </g>
        <Text x={214} y={150} text="Drag the blue end" />
        <Text x={214} y={166} text="to turn the robot." />
        {branch(212, !done, 'Not done yet', 'Use the controller’s output', 'to follow the plan.')}
        {branch(264, done, 'At the goal', 'Output 0, so the robot rests.', 'Keep checking every loop.')}
      </svg>
      <p className={s.say} aria-live="polite">
        {done
          ? 'The plan has finished, and the robot is there. Now it can rest.'
          : plan === GOAL
            ? 'The plan has finished, but the robot isn’t there. The controller keeps pushing it toward the goal.'
            : onPlan
              ? 'It’s right on the plan, so it’s at the setpoint. But resting here would stop the turn halfway.'
              : Math.abs(at - GOAL) < CLOSE
                ? 'It’s facing the goal, but the plan isn’t there yet. The controller pulls it back to the plan.'
                : 'The plan moves toward the goal a little every loop. The robot chases the plan, not the goal.'}
      </p>
    </Frame>
  );
}

// A practice robot turning in place, not Horse. The controller asks for a turning speed, and the drive takes a moment to get there.
const ROBOT = { kS: 10, stick: 12, kV: 1, kA: 0.15, lag: 0.045 };
const LIMIT = 360;
const SECONDS = 5;
const HIT: [number, number] = [1.6, 1.8];
const goal = (t: number) => (t < 0.3 ? 0 : t < 2.8 ? 90 : -30);
const HITS = { hit: 1 };
const STAGES: Stage[] = [
  { id: 'start', right: 'The plan turns to 90°, then back to −30°. The robot doesn’t turn at all. Unlock the first gain.' },
  { id: 'kG', unused: 'Gravity doesn’t turn a robot on a flat floor, so kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
  { id: 'kS', good: [11, 12], low: 'Nothing turns, and it won’t until you pass friction. Too low looks the same as right, so find where it turns first.', right: 'Still not turning, but right on the edge. Now any extra push will turn it.', high: 'It creeps around whenever the plan is moving. That’s the edge you’re looking for. Go back until it just stops.' },
  { id: 'plan', check: steadyEnough(goal, SECONDS), until: 'kA', low: 'Look at the dashed **Planned speed**. It never holds a speed for long. Lower **Max speed** until the top is flat for a good while.', right: 'The planned speed has a long, flat top. That’s the part to compare when you tune kV.', high: 'Now it’s so slow that it doesn’t arrive before the next turn. Speed it up a little.' },
  { id: 'kV', good: [0.9, 1.1], low: 'It turns slower than the plan, so it stops short.', right: 'It turns about as far as the plan, but late. This controller’s output is already a speed, so it makes sense that kV is close to 1.', high: 'It turns faster than the plan, and goes too far.' },
  { id: 'kA', good: [0.1, 0.2], low: 'It’s late to every turn. A robot takes a moment to get going.', right: 'It starts with the plan, and the two lines nearly match.', high: 'It jumps ahead of the plan at the start of each turn.' },
  { id: 'fast', check: nearLimit(goal, SECONDS, LIMIT), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The drive can turn much faster than this. Ask for more.', high: 'The plan alone asks for nearly all the turning speed there is, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now another robot **hits a corner** and spins it. No feedforward could know that was coming.', base: HITS, good: [3, 8], low: 'After the hit, it takes forever to turn back.', right: 'It turns back quickly, but may swing past a little. The next gain helps with that.', high: 'It overcorrects. After the hit it swings from side to side instead of settling.' },
  { id: 'kD', setup: 'The same hit again.', base: HITS, good: [0.2, 0.8], low: 'It swings past the angle after the hit. A little kD calms that down.', right: 'It comes back with less of a swing.', high: 'The output graph is getting jumpy. Every small change gets a hard push.' },
  { id: 'kI', setup: 'The same hit again.', base: HITS, good: [0, 0], right: 'It comes back by itself. Try raising kI, and watch what happens after the hit.', high: 'It adds up error during the hit, then turns too far the other way. Put it back to `0`.' },
  { id: 'profile', right: 'The S-curve eases in, so the robot doesn’t jerk, but the turn can take a little longer. Raise the limits too, and see where the robot stops keeping up. That’s the whole process. Now try it on your own in the other tab.' },
];

/** Tune a robot that turns to face an angle, and gets hit on the way. */
export function TurnTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key } = useTuning({
    gains: { kS: { max: 40, step: 1 }, kV: { max: 2, step: 0.1 }, kA: { max: 0.6, step: 0.05 }, kG: { max: 40, step: 1 }, kP: { max: 30, step: 0.5 }, kI: { max: 30, step: 1 }, kD: { max: 3, step: 0.1 } },
    plan: { speed: { start: 80, max: 400, step: 10 }, acceleration: { start: 300, max: 2000, step: 50 }, jerk: { start: 4000, max: 40000, step: 1000 }, unit: '°' },
    output: 'turning speed',
    checks: { hit: 'Get hit by a robot' },
    stages: STAGES,
    rough: { speed: 180, acceleration: 300 },
  });
  const hit = v.hit === 1;
  const run = useMemo(
    () => simulate({ plant: ROBOT, limit: LIMIT, gains: v, seconds: SECONDS, of: 'position', goal, profile, shove: (t) => (hit && t >= HIT[0] && t < HIT[1] ? 200 : 0) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
    [key],
  );
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      [
        { label: 'Which way the plan and the robot face', min: -60, max: 140, height: 140, series: [{ name: 'Plan', unit: '°', goal: true, points: points((x) => x.goal) }, { name: 'Robot', unit: '°', points: points((x) => x.value) }] },
        { label: 'Turning speed the controller asks for', min: -390, max: 390, height: 90, series: [{ name: 'Fastest the drive can turn', goal: true, points: [[0, LIMIT], [SECONDS, LIMIT]] as [number, number][] }, { name: 'Output', unit: '°/s', points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, profile, '°'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile is a new run
  }, [run]);
  return (
    <Simulator
      title="Tune a practice robot that turns"
      guide={guide}
      steps={[
        { do: 'Raise `kS` until the robot just starts to creep, then go back one step.', why: 'kS covers friction. A robot’s tires grip the carpet, so a very small turn command does nothing at all.' },
        { do: 'Raise `kV` until the robot turns as far as the plan.', why: 'The output here is a turning speed, and kV turns the planned speed into an output. They’re the same thing, so kV should be close to 1.' },
        { do: 'Raise `kA` until the robot isn’t late. Leave `kG` at `0`.', why: 'A heavy robot takes a moment to get up to speed. kA asks for extra at the start of a turn. There’s no gravity to fight, so kG has no job.' },
        { do: 'Tick **Get hit by a robot**. Try `kP` at `1`, then `6`, then `25`.', why: 'At 1 it takes forever to turn back. At 25 the drive can’t react as fast as the controller changes its mind, so the robot swings.' },
        { do: 'Set `kP` to `6`, and raise `kD` to `0.4`.', why: 'kD pushes against quick changes, so there’s less of a swing after the hit.' },
        { do: 'Try `kI` at `10`, then put it back to `0`.', why: 'It adds up error during the hit, then turns too far the other way.' },
        { do: 'Set `kS`, `kV` and `kA` to `0`, and compare.', why: 'The robot’s own turning controller only has kP and kD. It still gets there, but it’s always behind its plan, because kP needs some error before it pushes at all.' },
        { do: 'Put them back. Set **Max speed** to `200` and **Max accel** to `600`, then try the **S-curve**.', why: 'A faster plan leaves less room for feedback. The S-curve takes slightly longer, but the robot doesn’t jerk.' },
      ]}
      example={['`kS` `13` creeps, so use `12`.', '`kV` `1` and `kA` `0.15` match the plan.', '`kG` and `kI` stay at `0`.', '`kP` `6` with `kD` `0.4` recovers from the hit.']}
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
        say={(t) => `facing ${(Math.round(sampleAt(run, t, SECONDS).value) + 0).toFixed(0)}°`}
        draw={(t) => {
          const now = sampleAt(run, t, SECONDS);
          const end = (d: number): [number, number] => [165 + 62 * Math.cos(rad(d)), 72 - 62 * Math.sin(rad(d))];
          return (
            <svg viewBox="0 0 330 144" className={sim.scene} role="img" aria-label="The practice robot from above, turning. A dashed line shows where the plan faces.">
              <path d={`M165 72L${end(now.goal).join(' ')}`} stroke={INK} strokeWidth="2.5" strokeDasharray="5 5" />
              <RobotTop x={165} y={72} heading={now.value} size={26} />
              {hit && t >= HIT[0] && t < HIT[1] + 0.15 && <Text x={100} y={40} text="hit!" end bold color={ORANGE} />}
              <circle cx={end(goal(t))[0]} cy={end(goal(t))[1]} r="6" fill={FUEL} />
              <Text x={322} y={128} text="yellow: the goal" end />
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
