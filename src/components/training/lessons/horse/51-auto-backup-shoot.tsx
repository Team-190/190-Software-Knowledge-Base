import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { curve, follow, length, minus, type Point } from '../../model/field';
import { simulate } from '../../model/plant';
import Bench, { Check, sampleAt } from '../../simulator/Bench';
import { nearLimit, steadyEnough, type Stage } from '../../simulator/guide';
import { motionPlots } from '../../simulator/motionPlots';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { useTuning } from '../../simulator/Tuning';
import { Frame, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { useGrip } from './drive';
import { deg, HalfField, line, mx, my, PATHS } from './map';

const PATH = PATHS.BACK_UP_SHOOT.points;
const START = PATH[0];
const CUT = 2.3;
/** Where the code thought the robot was before the auto: wherever it was last. */
const OLD: Point = { x: 2.7, y: 5.1 };
const SECONDS = 2.6;

/** The robot follows the path by its own idea of where it is. Wherever it's wrong at the start, it's still wrong at the end. */
export function WrongStart(): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: START.x, y: START.y });
  const [resets, setResets] = useState(false);
  const [t, setT] = useState(0);
  const believed = resets ? START : OLD;
  const real = useMemo(() => follow(PATH, robot, believed), [robot, believed]);
  const box = useFrames((dt) => t < SECONDS && setT(Math.min(SECONDS, t + dt)));
  const put = (p: Point) => {
    setRobot({ x: Math.max(3, Math.min(3.7, p.x)), y: Math.max(3, Math.min(4.75, p.y)) });
    setT(0);
  };
  const grip = useGrip((x, y) => put({ x: (x - mx(0)) / (mx(1) - mx(0)), y: (my(0, CUT) - y) / (my(0, CUT) - my(1, CUT)) }));
  const still = useCalm();
  const i = still ? PATH.length - 1 : Math.round((t / SECONDS) * (PATH.length - 1));
  const off = length(minus(real.at(-1)!, PATH.at(-1)!));
  const good = off < 0.1;
  return (
    <Frame box={box}>
      <HalfField top={CUT} bottom={CUT} aria-label="Horse's back-up-and-shoot path in front of the hub. A dashed line is the path, and a solid line is where the robot really goes. If the code has the wrong idea of where the robot starts, the robot ends up in the wrong place by the same amount.">
        <path d={line(PATH, CUT)} fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="5 5" />
        <path d={line(real, CUT)} fill="none" stroke={good ? GREEN : ORANGE} strokeWidth="3" />
        <circle cx={mx(PATH.at(-1)!.x)} cy={my(PATH.at(-1)!.y, CUT)} r="5" fill={INK} />
        <RobotTop x={mx(real[i].x)} y={my(real[i].y, CUT)} heading={deg(PATH[i].heading)} size={14} />
        <g
          {...grip}
          tabIndex={0}
          role="slider"
          aria-label="Where the robot is set down"
          aria-valuenow={Math.round(robot.y * 100) / 100}
          aria-valuetext={`${length(minus(robot, START)).toFixed(1)} meters from the path's start`}
          onKeyDown={(e) => {
            const by = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
            if (!by) return;
            e.preventDefault();
            put({ x: robot.x + by[0], y: robot.y + by[1] });
          }}
        >
          <circle cx={mx(robot.x)} cy={my(robot.y, CUT)} r="22" fill="transparent" />
          <circle cx={mx(robot.x)} cy={my(robot.y, CUT)} r="7" fill={BLUE} stroke="#fff" strokeWidth="2" />
        </g>
        <Text x={322} y={18} text="drag the blue dot" end />
        <Text x={322} y={126} text="dashed: the path" end color={DIM} />
      </HalfField>
      <p className={s.big}>
        {off.toFixed(1)} m <span>from where it should end</span>
      </p>
      <div className={s.controls}>
        <Check
          label="Tell the code where it starts"
          on={resets}
          set={(v) => {
            setResets(v);
            setT(0);
          }}
        />
        <button type="button" onClick={() => setT(0)}>
          Drive it
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {!resets
          ? 'The code still believes an old position, so it “corrects” for an error that isn’t there.'
          : good
            ? 'The code is told it’s at the start of the path, and it really is. Now set the robot down somewhere else.'
            : 'The code was told it’s at the start of the path, but you set it down somewhere else. It ends up off by just as much.'}
      </p>
    </Frame>
  );
}

// A practice robot driving a practice path, not Horse. The controller asks for a speed, and the robot takes a moment to get there.
const ROBOT = { kS: 0.12, stick: 0.15, kV: 1, kA: 0.12, lag: 0.08 };
const LIMIT = 4;
const LONG = 5.5;
const goal = (t: number) => (t < 0.3 ? 0 : t < 3 ? 3 : 0.5);
const HIT: [number, number] = [1, 1.25];
const HITS = { hit: 1 };
const STAGES: Stage[] = [
  { id: 'start', right: 'The plan drives 3 meters along the path, then most of the way back. The robot sits still. Unlock the first gain.' },
  { id: 'kG', unused: 'The floor is flat, so gravity doesn’t push the robot along it. kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
  { id: 'kS', good: [0.13, 0.15], low: 'Nothing moves, and it won’t until you pass friction. Too low looks the same as right, so find where it moves first.', right: 'Still not moving, but right on the edge. Now any extra push will move it.', high: 'It creeps along on friction’s share alone. That’s the edge you’re looking for. Go back until it just stops.' },
  { id: 'plan', check: steadyEnough(goal, LONG), until: 'kA', low: 'Look at the dashed **Planned speed**. It never holds a speed for long. Lower **Max speed** or raise **Max accel** until the top is flat for a good while.', right: 'The planned speed has a long, flat top, with a clear ramp on each side.', high: 'Now it’s so slow that it doesn’t arrive before it has to come back. Speed it up a little.' },
  { id: 'kV', good: [0.95, 1.05], low: 'It drives slower than the plan, so it stops short.', right: 'It drives about as far as the plan, but late. The output here is already a speed, so it makes sense that kV is close to 1.', high: 'It drives faster than the plan, and goes too far.' },
  { id: 'kA', good: [0.15, 0.25], low: 'It’s behind the plan the whole way. A robot takes a moment to get going.', right: 'It starts with the plan, and the two lines nearly match.', high: 'It jumps ahead of the plan when it speeds up.' },
  { id: 'fast', check: nearLimit(goal, LONG, LIMIT), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The drive can go much faster than this. Ask for more.', high: 'The plan alone asks for nearly all the speed there is, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now another robot **pushes it back** along the path. No feedforward could know that was coming.', base: HITS, good: [2, 6], low: 'After the push, it stays behind for a long time.', right: 'It catches up after the push, and goes past the plan a little.', high: 'It overcorrects. After the push it speeds up and slows down again and again.' },
  { id: 'kD', setup: 'The same push again.', base: HITS, good: [0.2, 0.8], low: 'It goes past the plan after the push. A little kD calms that down.', right: 'It catches up with less of an overshoot.', high: 'The output gets jumpy. Every small change gets a hard push.' },
  { id: 'kI', setup: 'The same push again.', base: HITS, good: [0, 0], right: 'It catches up by itself. Try raising kI, and watch what happens after the push.', high: 'It adds up error during the push, then drives too far past the plan. Put it back to `0`.' },
  { id: 'profile', right: 'The S-curve eases in, so the wheels are less likely to slip, but the drive takes a little longer. That’s the whole process. Now try it on your own in the other tab.' },
];
/** The practice path, seen from above: 3 meters long, about 60 units to a meter. */
const TRACK = curve([{ x: 40, y: 104 }, { x: 100, y: 46 }, { x: 170, y: 60 }, { x: 214, y: 104 }, { x: 290, y: 62 }], 150);
const spot = (far: number) => {
  const i = Math.max(0, Math.min(TRACK.length - 2, Math.round((far / 3) * (TRACK.length - 1))));
  const [a, b] = [TRACK[i], TRACK[i + 1]];
  return { ...a, way: (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI };
};

/** Tune how a robot keeps its place along a path, and gets pushed on the way. */
export function PathTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key } = useTuning({
    gains: { kS: { max: 0.4, step: 0.01 }, kV: { max: 2, step: 0.05 }, kA: { max: 0.6, step: 0.05 }, kG: { max: 0.4, step: 0.01 }, kP: { max: 30, step: 0.5 }, kI: { max: 30, step: 1 }, kD: { max: 3, step: 0.1 } },
    plan: { speed: { start: 2, max: 5, step: 0.1 }, acceleration: { start: 4, max: 15, step: 0.5 }, jerk: { start: 40, max: 300, step: 5 }, unit: 'm' },
    output: 'driving speed',
    checks: { hit: 'Get pushed back by a robot' },
    stages: STAGES,
    rough: { speed: 3, acceleration: 2.5 },
  });
  const hit = v.hit === 1;
  const run = useMemo(
    () => simulate({ plant: ROBOT, limit: LIMIT, gains: v, seconds: LONG, of: 'position', goal, profile, shove: (t) => (hit && t >= HIT[0] && t < HIT[1] ? -3 : 0) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
    [key],
  );
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      [
        { label: 'How far along the path the plan and the robot are', min: -0.3, max: 3.8, height: 140, series: [{ name: 'Plan', unit: 'm', goal: true, points: points((x) => x.goal) }, { name: 'Robot', unit: 'm', points: points((x) => x.value) }] },
        { label: 'Speed the controller asks for', min: -4.4, max: 4.4, height: 90, series: [{ name: 'Fastest the robot can drive', goal: true, points: [[0, LIMIT], [LONG, LIMIT]] as [number, number][] }, { name: 'Output', unit: 'm/s', points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, profile, 'm'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile is a new run
  }, [run]);
  return (
    <Simulator
      title="Tune a practice robot that follows a path"
      guide={guide}
      steps={[
        { do: 'Raise `kS` until the robot just starts to creep, then go back one step.', why: 'kS covers friction. A very small speed command doesn’t move a heavy robot at all.' },
        { do: 'Raise `kV` until the robot gets as far as the plan.', why: 'The output is a speed, and so is the plan, so kV should be close to 1. PathPlanner does this part for you: it always adds the path’s own speed.' },
        { do: 'Raise `kA` until the robot isn’t behind. Leave `kG` at `0`.', why: 'A heavy robot takes a moment to get up to speed, and kA asks for extra while it does. The floor is flat, so kG has no job.' },
        { do: 'Tick **Get pushed back by a robot**. Try `kP` at `0`, then `4`, then `20`.', why: 'At 0 it never gets back to the plan. At 20 the robot can’t react as fast as the controller changes its mind, so it lurches.' },
        { do: 'Set `kP` to `4`, and raise `kD` to `0.4`.', why: 'kD pushes against quick changes, so it goes past the plan less when it catches up.' },
        { do: 'Try `kI` at `10`, then put it back to `0`.', why: 'It adds up error during the push, then drives too far past the plan.' },
        { do: 'Set **Max speed** to `2.4` and **Max accel** to `4`, then try the **S-curve**.', why: 'A path’s speed limits in PathPlanner are the same kind of numbers. A faster path leaves less room to catch up.' },
      ]}
      example={['`kS` `0.16` creeps, so use `0.14`.', '`kV` `1` and `kA` `0.2` match the plan.', '`kG` and `kI` stay at `0`.', '`kP` `4` with `kD` `0.4` catches up after the push.']}
    >
      <Bench
        wide
        lift={guide.speed}
        seconds={LONG}
        run={key}
        plots={plots}
        more={{
          title: 'Speed, acceleration and jerk, as % of their limits',
          plots: motion,
          note: profile.jerk ? 'The S-curve’s acceleration ramps up and down, so jerk stays inside its limit.' : 'The trapezoid’s acceleration jumps, so its jerk is a spike that runs off the graph.',
        }}
        say={(t) => `${(sampleAt(run, t, LONG).value + 0).toFixed(2)} m along`}
        draw={(t) => {
          const now = sampleAt(run, t, LONG);
          const [plan, robot] = [spot(now.goal), spot(now.value)];
          return (
            <svg viewBox="0 0 330 150" className={sim.scene} role="img" aria-label="The practice robot from above, driving along a curved path. A dashed outline shows where the plan is.">
              <path d={TRACK.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')} fill="none" stroke={DIM} strokeWidth="2.5" />
              <RobotTop x={robot.x} y={robot.y} heading={robot.way} size={14} />
              <RobotTop x={plan.x} y={plan.y} heading={plan.way} size={14} ghost />
              {hit && t >= HIT[0] && t < HIT[1] + 0.15 && <Text x={robot.x} y={robot.y - 26} text="pushed!" middle bold color={ORANGE} />}
              <Text x={322} y={142} text="dashed: the plan" end />
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
