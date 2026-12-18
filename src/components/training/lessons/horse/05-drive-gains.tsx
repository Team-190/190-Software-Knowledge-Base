import { useMemo, useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { simulate, type Plant } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { nearLimit, steadyEnough, type Stage } from '../../simulator/guide';
import { motionPlots } from '../../simulator/motionPlots';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { useTuning } from '../../simulator/Tuning';
import { Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

type Motor = 'drive' | 'steer';
const COLOR = { drive: BLUE, steer: ORANGE };

/** A wheel from above, with tread that rolls. */
function Tire({ x, y, angle, rolled, size = 1 }: { x: number; y: number; angle: number; rolled: number; size?: number }): JSX.Element {
  const shift = ((rolled % 12) + 12) % 12;
  return (
    <g transform={`translate(${x} ${y}) rotate(${-angle}) scale(${size})`}>
      <clipPath id="tire">
        <rect x="-15" y="-34" width="30" height="68" rx="7" />
      </clipPath>
      <rect x="-15" y="-34" width="30" height="68" rx="7" fill="#26282c" stroke={INK} strokeWidth="2.5" />
      <g clipPath="url(#tire)" stroke={DIM} strokeWidth="3">
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M-15 ${-46 + i * 12 + shift}h30`} />
        ))}
      </g>
    </g>
  );
}

/** One swerve module from above. Each motor does one job, with its own gains. */
export function TwoMotors(): JSX.Element {
  const [motor, setMotor] = useState<Motor>('drive');
  const [moved, setMoved] = useState({ rolled: 0, time: 0 });
  const box = useFrames((dt) => setMoved(motor === 'drive' ? { ...moved, rolled: moved.rolled - dt * 45 } : { ...moved, time: moved.time + dt }));
  const angle = 50 * Math.sin(moved.time * 1.6);
  const row = (m: Motor, y: number, title: string, gains: string) => (
    <g opacity={m === motor ? 1 : 0.45}>
      <rect x="4" y={y} width="156" height="56" rx="7" fill="#26282c" stroke={COLOR[m]} strokeWidth="2.5" />
      <Text x={82} y={y + 23} text={title} middle bold color="#fff" />
      <Text x={82} y={y + 42} text={gains} middle />
      <Arrow from={[164, y + 28]} to={[198, 106 + (y < 90 ? -18 : 18)]} color={COLOR[m]} />
    </g>
  );
  return (
    <Frame box={box}>
      <Choice<Motor> label="Motor" options={[['drive', 'Run the drive motor'], ['steer', 'Run the steer motor']]} value={motor} set={setMotor} />
      <svg viewBox="0 0 330 212" className={s.art} role="img" aria-label="One swerve module from above. The drive motor, with the drive gains, rolls the wheel. The steer motor, with the steer gains, turns the wheel to point another way.">
        {row('drive', 34, 'Drive motor', 'uses the drive gains')}
        {row('steer', 122, 'Steer motor', 'uses the steer gains')}
        <rect x="206" y="46" width="118" height="120" rx="10" fill="#34373d" stroke={INK} strokeWidth="2" />
        <Text x={265} y={38} text="Module, from above" middle />
        <Tire x={265} y={106} angle={angle} rolled={moved.rolled} />
        <Text x={265} y={186} text={motor === 'drive' ? 'rolls' : 'points'} middle bold color={COLOR[motor]} />
      </svg>
      <p className={s.say} aria-live="polite">
        {motor === 'drive' ? 'The drive motor holds a speed: how fast the wheel rolls.' : 'The steer motor holds an angle: which way the wheel points.'}
      </p>
    </Frame>
  );
}

// Practice motors, not Horse's. Both are run with torque current, the way Horse's are.
type Kind = { plant: Plant; limit: number; seconds: number; goal: (t: number) => number };
const STEER: Kind = { plant: { kS: 3, stick: 3.5, kV: 0.004, kA: 0.006, lag: 0.005 }, limit: 60, seconds: 3, goal: (t) => (t < 0.2 ? 0 : t < 1.8 ? 90 : -45) };
const DRIVE: Kind = { plant: { kS: 4, stick: 4.5, kV: 2, kA: 10, lag: 0.02 }, limit: 80, seconds: 5, goal: (t) => (t >= 0.3 && t < 3.6 ? 3 : 0) };
const SHOVED: [number, number] = [1.1, 1.2];
const CLIMB: [number, number] = [1.8, 2.1];
const ON = { trouble: 1 };
const TWIST = 'In amps, kA comes before kV. Amps are twist, and twist is what changes speed.';
const END = ' That’s the whole process. Now try it on your own in the other tab.';

const STEER_STAGES: Stage[] = [
  { id: 'start', right: 'The plan turns the wheel to 90°, then to −45°. The wheel stays put. Unlock the first gain.' },
  { id: 'kG', unused: 'The wheel turns flat on the floor, so gravity doesn’t pull it either way. kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
  { id: 'kS', good: [3, 3.5], low: 'Nothing turns, and it won’t until you pass friction. Too low looks the same as right, so find where it turns first.', right: 'Still not turning, but right on the edge. Now any extra push will turn it.', high: 'It turns on friction’s share alone. That’s the edge you’re looking for. Go back until it just stops.' },
  { id: 'plan', check: steadyEnough(STEER.goal, STEER.seconds), until: 'kV', low: 'Look at the dashed **Planned speed**. It’s a triangle: speed up, then straight into slowing down. Lower **Max speed** until the top is flat for a good while.', right: 'The planned speed has a long, flat top, with clear ramps on both sides.', high: 'Now it’s so slow that it doesn’t arrive before the next move. Speed it up a little.' },
  { id: 'kA', setup: TWIST, good: [0.006, 0.007], low: 'It’s slower than the plan, so it stops short.', right: 'It speeds up with the plan and ends up close to the right angle.', high: 'It gets more speed than the plan, and turns too far.' },
  { id: 'kV', good: [0.001, 0.003], low: 'It loses a little speed along the flat part, so it stops a bit short.', right: 'It stops close to the right angle. In amps kV is tiny, because there’s only a little drag to beat.', high: 'It keeps gaining speed along the flat part, and turns too far.' },
  { id: 'fast', check: nearLimit(STEER.goal, STEER.seconds, STEER.limit), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The motor has plenty left. Ask for more.', high: 'The plan alone takes nearly everything the motor has, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now something on the floor **knocks the wheel** sideways. No feedforward could know that was coming.', base: ON, good: [0.4, 1], low: 'The knock leaves it pointing the wrong way for a long time.', right: 'It comes back after the knock, but swings past a few times. The next gain fixes that.', high: 'It overcorrects more every time. The wheel swings wildly and never settles.' },
  { id: 'kD', setup: 'The same knock again.', base: ON, good: [0.04, 0.2], low: 'It still swings back and forth. Add some kD to calm it down.', right: 'It comes back and stays there.', high: 'The motor graph is jagged. Every tiny change gets a hard push, which wears out the gears.' },
  { id: 'kI', setup: 'The same knock again.', base: ON, good: [0, 0], right: 'kP and kD already bring it back. Try raising kI, and watch it start to swing again.', high: 'It keeps adding up error, then pushes past the goal. The more kI, the bigger the swing. Put it back to `0`.' },
  { id: 'profile', right: `The S-curve eases in, so the motor isn’t hit all at once, but the turn takes a little longer.${END}` },
];
const DRIVE_STAGES: Stage[] = [
  { id: 'start', right: 'The plan speeds up to 3 m/s, holds it, and stops. The wheel sits still. Unlock the first gain.' },
  { id: 'kG', unused: 'The robot drives on a flat floor. There’s nothing to hold up, so kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
  { id: 'kS', good: [4, 4.5], low: 'Nothing moves, and it won’t until you pass friction. Too low looks the same as right, so find where it moves first.', right: 'Still not moving, but right on the edge. Now any extra push will move it.', high: 'The robot creeps on friction’s share alone. That’s the edge you’re looking for. Go back until it just stops.' },
  { id: 'plan', of: 'acceleration', good: [1.5, 3], until: 'kV', low: 'It spends most of the run speeding up. Raise **Max accel** until the plan has a long, flat part.', right: 'A ramp that’s easy to see, then a long flat part. You’ll use the ramp for kA, and the flat part for kV.', high: 'That’s a steep ramp. Start gentle. You’ll speed it up once the first gains are right.' },
  { id: 'kA', setup: `${TWIST} Watch only the ramp for now.`, good: [9, 11], low: 'It can’t keep up with the ramp. This motor is pushing a whole robot.', right: 'It follows most of the ramp. Afterward it slowly loses speed, and the next gain fixes that.', high: 'It speeds up faster than the plan.' },
  { id: 'kV', good: [1.5, 2], low: 'It slowly loses speed along the flat part.', right: 'It holds its speed along the flat part.', high: 'It keeps gaining speed along the flat part.' },
  { id: 'fast', check: nearLimit(DRIVE.goal, DRIVE.seconds, DRIVE.limit, 'velocity'), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at. (On a real robot the tires can slip before the motor runs out.)', low: 'The motor has plenty left. Ask for more.', high: 'The plan alone takes nearly everything the motor has, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now the robot **pushes another robot** for a moment. No feedforward could know that.', base: ON, good: [20, 100], low: 'After the push it takes a long time to get its speed back.', right: 'It gets its speed back quickly.', high: 'The motor jumps between hard forward and letting go, and the robot jerks.' },
  { id: 'kD', setup: 'The same push again.', base: ON, good: [0, 1], right: 'There’s hardly any bounce to take out, so this wheel does fine with `0`. Try a lot of it and watch the motor.', high: 'The motor graph gets jagged, and the robot is no better for it. A real speed reading is noisy, which makes this worse.' },
  { id: 'kI', setup: 'The same push again.', base: ON, good: [0, 0], right: 'kP already gets the speed back, so there’s nothing left for kI to fix. Try raising it.', high: 'It adds up error during the push, then drives too fast afterward. Put it back to `0`.' },
  { id: 'profile', right: `The S-curve eases in, so the robot doesn’t jerk, but it takes a little longer to get to speed.${END}` },
];

const STEPS: Record<Motor, { steps: { do: string; why: string }[]; example: string[] }> = {
  steer: {
    steps: [
      { do: 'Raise `kS` until the wheel just starts to turn, then go back one step.', why: 'kS covers friction. Getting unstuck takes more than staying in motion, so stop just short.' },
      { do: 'Raise `kA` until the wheel stops near the right angle.', why: 'These gains are in amps. Amps are twist, and twist is what changes speed, so kA does most of the work.' },
      { do: 'Raise `kV` a step or two until it lands even closer. Leave `kG` at `0`.', why: 'Once it’s turning there’s only a little drag to beat, so kV is tiny. The wheel turns flat on the floor, so there’s nothing for kG to hold up.' },
      { do: 'Tick **Knock the wheel**. Try `kP` at `0.2`, then `2`.', why: 'At 0.2 the wheel hardly comes back. At 2 it overcorrects more every time and never settles.' },
      { do: 'Set `kP` to `1` and raise `kD` until the swinging stops.', why: 'kD pushes against quick changes, like a shock absorber. A steer motor turns something light with very little drag, so it needs that help.' },
      { do: 'Try `kI` at `5`, then put it back to `0`.', why: 'It keeps adding up error from the knock, and pushes the wheel past its goal.' },
      { do: 'Set **Max speed** to `800` and **Max accel** to `6000`. Then try the **S-curve**.', why: 'A faster plan uses nearly all of the motor. The S-curve takes slightly longer, but doesn’t hit the motor all at once.' },
    ],
    example: ['`kS` `4` turns it, so use `3.5`.', '`kA` `0.006` and `kV` `0.002` land close to the angle.', '`kG` and `kI` stay at `0`.', '`kP` `1` with `kD` `0.1` recovers from the knock without swinging.'],
  },
  drive: {
    steps: [
      { do: 'Raise `kS` until the robot just starts to creep, then go back one step.', why: 'kS covers friction. Getting unstuck takes more than staying in motion, so stop just short.' },
      { do: 'Raise `kA` until the wheel follows the ramp.', why: 'These gains are in amps. Amps are twist, and a whole robot takes a lot of twist to speed up.' },
      { do: 'Raise `kV` until it holds its speed along the flat part. Leave `kG` at `0`.', why: 'At a steady speed there’s only drag to beat. The floor is flat, so there’s nothing for kG to hold up.' },
      { do: 'Tick **Push another robot**. Try `kP` at `5`, then `40`, then `300`.', why: 'At 5 it takes forever to get its speed back. At 300 the motor jumps around.' },
      { do: 'Set `kP` to `40`. Try `kD` at `5`, then put it back to `0`.', why: 'There’s no real bounce for kD to fix here. It only makes the motor’s job jagged.' },
      { do: 'Try `kI` at `100`, then put it back to `0`.', why: 'It adds up error during the push, then drives too fast until it has undone it.' },
      { do: 'Set **Max accel** to `5.5`. Then try the **S-curve**.', why: 'A faster plan uses nearly all of the motor. The S-curve takes slightly longer, but the robot doesn’t jerk.' },
    ],
    example: ['`kS` `5` creeps, so use `4.5`.', '`kA` `10` follows the ramp.', '`kV` `2` holds the speed.', '`kG`, `kI` and `kD` stay at `0`.', '`kP` `40` gets the speed back after the push.'],
  },
};

/** Tune both motors of a practice module: one holds an angle, the other holds a speed. */
export function ModuleTuner(): JSX.Element {
  const tab = useState(false);
  const [motor, setMotor] = useState<Motor>('steer');
  const tuning = {
    steer: useTuning({
      gains: { kS: { max: 10, step: 0.5 }, kV: { max: 0.02, step: 0.001 }, kA: { max: 0.02, step: 0.001 }, kG: { max: 10, step: 0.5 }, kP: { max: 5, step: 0.1 }, kI: { max: 20, step: 1 }, kD: { max: 0.5, step: 0.02 } },
      plan: { speed: { start: 200, max: 1200, step: 50 }, acceleration: { start: 2000, max: 12000, step: 500 }, jerk: { start: 60000, max: 400000, step: 10000 }, unit: '°' },
      output: 'amps',
      checks: { trouble: 'Knock the wheel' },
      stages: STEER_STAGES,
      rough: { speed: 600, acceleration: 2000 },
      tab,
    }),
    drive: useTuning({
      gains: { kS: { max: 15, step: 0.5 }, kV: { max: 10, step: 0.5 }, kA: { max: 25, step: 1 }, kG: { max: 10, step: 0.5 }, kP: { max: 400, step: 5 }, kI: { max: 200, step: 10 }, kD: { max: 10, step: 0.5 } },
      plan: { acceleration: { start: 2, max: 12, step: 0.5 }, jerk: { start: 20, max: 100, step: 5 }, unit: 'm' },
      output: 'amps',
      checks: { trouble: 'Push another robot' },
      stages: DRIVE_STAGES,
      rough: { acceleration: 1 },
      tab,
    }),
  }[motor];
  const { values: v, profile, panel, guide, key } = tuning;
  const kind = motor === 'steer' ? STEER : DRIVE;
  const steer = motor === 'steer';
  const trouble = v.trouble === 1;
  const { seconds, goal, limit } = kind;
  const id = `${motor} ${key}`;
  const run = useMemo(() => {
    let far = 0;
    return simulate({
      plant: kind.plant,
      limit,
      gains: v,
      seconds,
      of: steer ? 'position' : 'velocity',
      goal,
      profile: steer ? profile : { ...profile, velocity: 3 },
      shove: (t) => (steer && trouble && t >= SHOVED[0] && t < SHOVED[1] ? 20 : 0),
      loads: !steer && trouble ? [{ from: CLIMB[0], to: CLIMB[1], volts: 60 }] : [],
    }).map((x) => ({ ...x, far: (far += x.velocity * 0.02) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `id` is every value
  }, [id]);
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    const [unit, name] = steer ? ['°', 'Wheel'] : ['m/s', 'Robot'];
    return [
      [
        { label: steer ? 'Which way the plan and the wheel point' : 'How fast the plan and the robot go', min: steer ? -100 : -0.6, max: steer ? 150 : 4.2, height: 140, series: [{ name: 'Plan', unit, goal: true, points: points((x) => x.goal) }, { name, unit, points: points((x) => x.value) }] },
        { label: 'Motor torque current', min: -limit * 1.08, max: limit * 1.08, height: 90, series: [{ name: 'Current limit', goal: true, points: [[0, limit], [seconds, limit]] as [number, number][] }, { name: 'Motor', unit: 'A', points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, steer ? profile : { ...profile, velocity: 3 }, steer ? '°' : 'm', steer ? 'position' : 'velocity'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile is a new run
  }, [run]);
  const busy = (t: number, [from, to]: [number, number]) => trouble && t >= from && t < to + 0.15;
  return (
    <Simulator title="Tune a practice module" guide={guide} first={<Choice<Motor> label="Motor" options={[['steer', 'Steer motor'], ['drive', 'Drive motor']]} value={motor} set={setMotor} />} steps={STEPS[motor].steps} example={STEPS[motor].example}>
      <Bench
        key={motor}
        wide
        lift={guide.speed && steer}
        seconds={seconds}
        run={id}
        plots={plots}
        more={{
          title: 'Speed, acceleration and jerk, as % of their limits',
          plots: motion,
          note: profile.jerk ? 'The S-curve’s acceleration ramps up and down, so jerk stays inside its limit.' : `The ${steer ? 'trapezoid' : 'straight ramp'}’s acceleration jumps, so its jerk is a spike that runs off the graph.`,
        }}
        say={(t) => (steer ? `${(Math.round(sampleAt(run, t, seconds).value) + 0).toFixed(0)}°` : `${(Math.round(sampleAt(run, t, seconds).value * 10) / 10 + 0).toFixed(1)} m/s`)}
        draw={(t) => {
          const now = sampleAt(run, t, seconds);
          return steer ? (
            <svg viewBox="0 0 330 130" className={sim.scene} role="img" aria-label="The practice wheel from above, turning. A dashed line shows where the plan points.">
              <Tire x={165} y={66} angle={now.value} rolled={0} size={0.85} />
              <path d="M165 14V-58" transform={`translate(0 66) rotate(${-now.goal} 165 0) translate(0 -14)`} stroke={ORANGE} strokeWidth="2.5" strokeDasharray="5 5" />
              <Text x={220} y={112} text="dashed: the plan" />
              {busy(t, SHOVED) && <Text x={100} y={30} text="knock!" end bold color={ORANGE} />}
            </svg>
          ) : (
            <svg viewBox="0 0 330 112" className={sim.scene} role="img" aria-label="The practice robot from the side, driving. The marks on the floor move past it.">
              <path d="M0 92H330" stroke={INK} strokeWidth="2" />
              {Array.from({ length: 9 }, (_, i) => (
                <path key={i} d={`M${((((i * 44 - now.far * 60) % 396) + 396) % 396) - 30} 92v9`} stroke={DIM} strokeWidth="3" />
              ))}
              <rect x="105" y="42" width="120" height="30" rx="5" fill="#1c4f8f" stroke={INK} strokeWidth="2" />
              {[128, 202].map((x) => (
                <g key={x} transform={`translate(${x} 78) rotate(${(now.far * 60 * 180) / (Math.PI * 14)})`}>
                  <circle r="14" fill="#26282c" stroke={INK} strokeWidth="3" />
                  <path d="M-10 0H10M0 -10V10" stroke={INK} strokeWidth="2" />
                </g>
              ))}
              {busy(t, CLIMB) && <rect x="229" y="42" width="60" height="46" rx="5" fill="#6b3a26" stroke={ORANGE} strokeWidth="2" />}
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
