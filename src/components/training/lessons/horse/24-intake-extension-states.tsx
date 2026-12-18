import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { nearLimit, steadyEnough, type Stage } from '../../simulator/guide';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { useTuning } from '../../simulator/Tuning';
import { motionPlots } from '../../simulator/motionPlots';
import { Choice, Frame, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { ALONG, HOME, IntakeSide, OUT, toward } from './intake';

type State = 'STOW' | 'INTAKE' | 'MANUAL_EXTEND' | 'SLOW_MOVE';
const SAY: Record<State, string> = {
  STOW: 'periodic() sends the intake to STOW’s spot, and holds it there.',
  INTAKE: 'periodic() sends the intake to INTAKE’s spot, and holds it there.',
  MANUAL_EXTEND: 'periodic() keeps asking the trigger where to go. Squeeze it: a full squeeze pulls the intake all the way in.',
  SLOW_MOVE: 'A command is moving the motors itself, slowly. periodic() stays out of the way.',
};

/** Who decides where the intake goes? Depends on the state: a fixed spot, the driver's trigger, or a command. */
export function WhoDecides(): JSX.Element {
  const [state, setState] = useState<State>('STOW');
  const [squeeze, setSqueeze] = useState(0.4);
  const [at, setAt] = useState(0);
  const [slow, setSlow] = useState(0); // where SLOW_MOVE is headed
  // The same formula as linearExtensionMap(), with its curve turned off like on the robot.
  const goal = state === 'INTAKE' ? OUT : state === 'MANUAL_EXTEND' ? (1 - squeeze) * OUT : state === 'SLOW_MOVE' ? slow : 0;
  const open = state === 'SLOW_MOVE';
  const box = useFrames((dt) => at !== goal && setAt(toward(at, goal, dt * (open ? 0.05 : 0.5))));
  const still = useCalm();
  const shown = still ? goal : at;
  const change = (next: State) => {
    if (next === 'SLOW_MOVE') setSlow(at < OUT / 2 ? OUT : 0);
    setState(next);
  };
  const source = state === 'MANUAL_EXTEND' ? 'trigger' : open ? 'command' : 'spot';
  const node = (x: number, name: string, on: boolean, color: string) => (
    <g opacity={on ? 1 : 0.35}>
      <rect x={x} y="2" width="98" height="28" rx="6" fill="#26282c" stroke={on ? color : DIM} strokeWidth={on ? 3 : 1.5} />
      <Text x={x + 49} y={20} text={name} middle bold={on} />
    </g>
  );
  return (
    <Frame box={box}>
      <Choice<State> label="Extension state" code options={[['STOW', 'STOW'], ['INTAKE', 'INTAKE'], ['MANUAL_EXTEND', 'MANUAL_EXTEND'], ['SLOW_MOVE', 'SLOW_MOVE']]} value={state} set={change} />
      <svg
        viewBox="0 0 330 214"
        className={s.art}
        role="img"
        aria-label="Three things can decide where the intake goes: a fixed spot, the driver's trigger, or a command. In STOW and INTAKE, periodic() uses that state's fixed spot. In MANUAL_EXTEND, periodic() uses the trigger. In SLOW_MOVE, a command's wire goes straight to the motors, past periodic()."
      >
        {node(4, 'Fixed spot', source === 'spot', BLUE)}
        {node(116, 'Trigger', source === 'trigger', BLUE)}
        {node(228, 'A command', source === 'command', ORANGE)}
        <g fill="none" strokeWidth="3">
          <path d="M53 30V44H110V56" stroke={source === 'spot' ? BLUE : DIM} opacity={source === 'spot' ? 1 : 0.35} />
          <path d="M165 30V44H110V56" stroke={source === 'trigger' ? BLUE : DIM} opacity={source === 'trigger' ? 1 : 0.35} />
          <path d="M110 86V112" stroke={open ? DIM : BLUE} opacity={open ? 0.35 : 1} />
          <path d="M277 30V112" stroke={open ? ORANGE : DIM} opacity={open ? 1 : 0.35} />
        </g>
        <g opacity={open ? 0.45 : 1}>
          <rect x="54" y="56" width="112" height="30" rx="6" fill="#26282c" stroke={open ? DIM : BLUE} strokeWidth="2.5" />
          <text x="110" y="76" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" fontFamily="var(--ifm-font-family-monospace)">
            periodic()
          </text>
        </g>
        {open && <Text x={176} y={76} text="does nothing" />}
        <path d="M54 116H326" stroke={open ? ORANGE : BLUE} strokeWidth="3" />
        <Text x={4} y={120} text="Motors" />
        <g transform="translate(0 122)">
          <IntakeSide out={shown} />
          {!open && <path d={`M${HOME - goal * ALONG} 24v-13m-5 8l5 6l5 -6`} stroke={INK} strokeWidth="2" fill="none" />}
        </g>
      </svg>
      <label className={s.slide} data-off={state !== 'MANUAL_EXTEND' || undefined}>
        <span>Trigger</span>
        <input type="range" min={0} max={1} step={0.01} value={squeeze} disabled={state !== 'MANUAL_EXTEND'} aria-label="How far the trigger is squeezed" aria-valuetext={`${Math.round(squeeze * 100)}%`} onChange={(e) => setSqueeze(Number(e.target.value))} />
        <span>{Math.round(squeeze * 100)}%</span>
      </label>
      <p className={s.say} aria-live="polite">
        {SAY[state]}
      </p>
    </Frame>
  );
}

// A practice slide, not Horse's: heavier, on a faster gear, so mistakes are easy to see.
const SLIDE = { kS: 0.5, stick: 0.6, kV: 4, kA: 1 };
const SECONDS = 4.5;
const GO = 0.3;
const BACK = 3;
const WALL: [number, number] = [1.7, 2.1]; // when the robot bumps a wall, if it does
/** It can slide a little past where it's told to go, at both ends, so overshoot shows. */
const STOPS: [number, number] = [-0.04, OUT + 0.06];

const goal = (t: number) => (t >= GO && t < BACK ? OUT : 0);

/** The same walk-through as every tuner, on this slide. */
const WALLED = { bump: 1 };
const STAGES: Stage[] = [
  { id: 'start', right: 'The plan goes out and back. The slide doesn’t move at all. Unlock the first gain.' },
  { id: 'kG', unused: 'This slide is **flat**. Gravity doesn’t pull it in or out, so there’s nothing to hold up, and kG stays at `0`.', right: 'Nothing to tune here. Unlock the next gain. (An elevator or an arm would need kG.)' },
  { id: 'kS', good: [0.5, 0.6], low: 'Nothing moves, and it won’t until you pass friction. That’s the tricky part: too low looks the same as right, so find where it moves first.', right: 'Still not moving, but right on the edge. Now any extra push will move it.', high: 'It creeps along whenever the plan is moving. That’s the edge you’re looking for. Go back until it just stops creeping.' },
  { id: 'plan', check: steadyEnough(goal, SECONDS), until: 'kA', low: 'Look at the dashed **Planned speed**. It’s a triangle: speed up, then straight into slowing down. It never holds a speed. Lower **Max speed** until the top is flat for a good while.', right: 'The planned speed has a long, flat top. That’s the part to compare when you tune kV.', high: 'Now it’s so slow that it doesn’t arrive before the next move. Speed it up a little.' },
  { id: 'kV', good: [3.5, 4.5], low: 'It’s slower than the plan, so it stops short.', right: 'It goes about as far as the plan. It’s still late, and the next gain fixes that.', high: 'It’s faster than the plan, and runs past the goal.' },
  { id: 'kA', good: [0.8, 1.2], low: 'The right top speed, but it takes too long to get there.', right: 'It starts with the plan, and the two lines nearly match.', high: 'It jumps ahead of the plan, then gets pulled back too hard.' },
  { id: 'fast', check: nearLimit(goal, SECONDS, 12), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The motor has plenty left. Ask for more.', high: 'The plan alone takes nearly everything the motor has, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now the robot **bumps a wall**. No feedforward could know that was coming.', base: WALLED, good: [60, 300], low: 'The bump shoves the slide a long way in, and it’s slow to come back.', right: 'It pushes back against the bump and recovers quickly. Look closely, and there may be a bounce after it.', high: 'Look at the motor. It keeps changing its mind, and if you go higher it slams between its limits and the slide shakes.' },
  { id: 'kD', setup: 'The same bump again.', base: WALLED, good: [4, 40], low: 'After the bump it can overshoot before it settles. A little kD takes that out.', right: 'It comes back from the bump without bouncing.', high: 'The slide looks fine, but the motor graph is jagged. Every tiny change gets a hard push, which wears out the gearbox.' },
  { id: 'kI', setup: 'The same bump again.', base: WALLED, good: [0, 0], right: 'It settles a few millimeters off, which is plenty for an intake. Try raising kI, and watch what happens after the bump.', high: 'It keeps adding up error during the bump, then pushes the slide past its goal afterward. Put it back to `0`.' },
  { id: 'profile', right: 'The S-curve eases in, so the motor isn’t hit all at once, but the move can take a little longer. Raise the limits too, and see where the slide stops keeping up. That’s the whole process. Now try it on your own in the other tab.' },
];

/** Tune a slide that follows a planned move: every gain, the plan itself, and a wall to bump into. */
export function SlideTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key } = useTuning({
    gains: { kS: { max: 3, step: 0.1 }, kV: { max: 12, step: 0.5 }, kA: { max: 3, step: 0.1 }, kG: { max: 3, step: 0.1 }, kP: { max: 800, step: 10 }, kI: { max: 400, step: 20 }, kD: { max: 100, step: 2 } },
    plan: { speed: { start: 0.5, max: 3, step: 0.1 }, acceleration: { start: 3, max: 20, step: 0.5 }, jerk: { start: 60, max: 400, step: 10 }, unit: 'm' },
    checks: { bump: 'Bump a wall' },
    stages: STAGES,
    rough: { speed: 2, acceleration: 3 },
  });
  const bump = v.bump === 1;
  const run = useMemo(
    () =>
      simulate({
        plant: SLIDE,
        gains: v,
        seconds: SECONDS,
        of: 'position',
        goal,
        profile,
        shove: (t) => (bump && t >= WALL[0] && t < WALL[1] ? -5 : 0),
        stops: STOPS,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
    [key],
  );
  const plots = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      { label: 'Where the plan and the slide are', min: -0.05, max: 0.38, height: 140, series: [{ name: 'Plan', unit: 'm', goal: true, points: points((x) => x.goal) }, { name: 'Slide', unit: 'm', points: points((x) => x.value) }] },
      { label: 'Motor volts', min: -13, max: 13, height: 90, series: [{ name: 'Battery limit', goal: true, points: [[0, 12], [SECONDS, 12]] as [number, number][] }, { name: 'Motor', unit: 'V', points: points((x) => x.volts) }] },
    ];
  }, [run]);
  const motion = useMemo(() => motionPlots(run, goal, profile, 'm'), [run]); // eslint-disable-line react-hooks/exhaustive-deps -- a new profile is a new run
  return (
    <Simulator
      title="Tune a practice slide"
      guide={guide}
      steps={[
        { do: 'Every gain is 0, so only the dashed **plan** moves. Raise `kS` until the slide just starts to creep, then go back one step.', why: 'kS is the push that cancels friction. Getting unstuck takes more than staying in motion, so stop just short of where it breaks free.' },
        { do: 'Raise `kV` until **Real speed**, under the boxes, gets as high as the dashed **Planned speed**.', why: 'kV turns the planned speed into volts before there’s any error. Too little and the slide is slower than its plan. Too much and it’s faster.' },
        { do: 'Raise `kA` until the speed lines’ slopes match too.', why: 'This slide is heavy, so changing speed takes a real push. Without kA it starts late and coasts past the end.' },
        { do: 'Leave `kG` at `0`.', why: 'kG holds a mechanism up against gravity. This slide is flat, so there’s nothing to hold up. An elevator or an arm would need it.' },
        { do: 'Set `kA` back to `0`, so something is wrong again. Set `kP` to `60`, then `600`.', why: 'kP pushes harder the farther the slide is from its plan. At 60 it arrives with too much speed, overshoots, and gets pulled back. At 600 it overreacts every time and never stops shaking.' },
        { do: 'Set `kP` to `160`. Raise `kD` until the wobble is gone.', why: 'kD pushes against quick changes, like a shock absorber. It takes the bounce out of a strong kP.' },
        { do: 'Set `kA` to `1`, `kP` to `40` and `kD` to `10`. Tick **Bump a wall**, then try `kI` at `200`.', why: 'kI adds up error over time. All that built up while the wall was pushing, so when the wall is gone the slide flies past its goal. Most mechanisms leave kI at 0. (Horse switches to a much weaker kP once the intake is out, so a hit just pushes it in.)' },
        { do: 'Untick the wall, set `kI` to `0` and `kP` to `80`. Set **Max speed** to `2` and **Max accel** to `10`. Then switch to the **S-curve** and watch the acceleration and jerk lines.', why: 'A trapezoid asks for full acceleration instantly, and then full braking instantly. The motor hits the 12-volt limit and falls behind. The S-curve limits **jerk**, how fast acceleration can change. The move takes slightly longer, but the slide can follow it. On a real robot, check kP and kD again after you speed up.' },
      ]}
      example={['`kS` `0.7` creeps, so use `0.6`.', '`kV` `3` is too slow. `4` matches.', '`kA` `1` lines up the slopes.', '`kG` and `kI` stay at `0`.', '`kP` `80` with `kD` `10` fixes small mistakes without a wobble.']}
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
          note: profile.jerk
            ? 'Acceleration is how fast speed changes, and jerk is how fast acceleration changes. The S-curve’s jerk is full one way, zero, or full the other way, so its acceleration ramps.'
            : 'Acceleration is how fast speed changes, and jerk is how fast acceleration changes. The trapezoid’s acceleration jumps, so its jerk is a spike that runs off the graph.',
        }}
        say={(t) => `${(Math.round(sampleAt(run, t, SECONDS).value * 100) / 100 + 0).toFixed(2)} m out`}
        draw={(t) => {
          const now = sampleAt(run, t, SECONDS);
          const roller = HOME - now.value * ALONG;
          const near = bump ? Math.max(0, WALL[0] - t, t - WALL[1]) : 9;
          return (
            <svg viewBox="0 4 330 86" className={sim.scene} role="img" aria-label="The practice slide moving out of the robot and back, with a dashed circle where the plan says it should be">
              <IntakeSide out={now.value} />
              <circle cx={HOME - now.goal * ALONG} cy="50" r="17" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
              {near < 0.5 && <path d={`M${roller - 20 - near * 160} 8V80`} stroke={ORANGE} strokeWidth="8" />}
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
