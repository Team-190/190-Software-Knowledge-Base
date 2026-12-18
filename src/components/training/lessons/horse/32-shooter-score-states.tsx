import { useMemo, useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, INK, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { motionPlots } from '../../simulator/motionPlots';
import { nearLimit, steadyEnough, type Stage } from '../../simulator/guide';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { useTuning } from '../../simulator/Tuning';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { Launcher, lookup } from './shooter';

/** Two made-up fixed shots. */
const SPOTS = { A: { hood: 12, speed: 150 }, B: { hood: 26, speed: 180 } };

/** Drive around: two of the three states keep asking for new numbers, and one keeps the ones it was given. */
export function WhoKnowsTheShot(): JSX.Element {
  const [far, setFar] = useState(2);
  const [spot, setSpot] = useState<'A' | 'B'>('A');
  const [last, setLast] = useState<'drive' | 'button'>();
  const score = lookup(far);
  const shot = SPOTS[spot];
  const column = (x: number, name: string, hood: number, speed: number, hot: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <Arrow from={[0, 62]} to={[0, 84]} color={hot ? BLUE : DIM} width={hot ? 3 : 2} />
      <Text x={0} y={102} text={name} middle bold color="#fff" />
      <g transform="translate(6 158) scale(.6)">
        <Launcher hood={hood} aim />
      </g>
      <Text x={0} y={218} text={`${hood.toFixed(1)}°`} middle bold={hot} color={hot ? '#fff' : INK} />
      <Text x={0} y={235} text={`${speed.toFixed(0)} rad/s`} middle bold={hot} color={hot ? '#fff' : INK} />
    </g>
  );
  return (
    <Frame>
      <svg
        viewBox="0 0 330 242"
        className={s.art}
        role="img"
        aria-label="Three shooters side by side: SCORE, FEED and FIXED_SHOTS. SCORE and FEED get their hood angle and flywheel speed from RobotState, which works them out again every loop. FIXED_SHOTS gets its numbers from a button press, and keeps them wherever the robot drives."
      >
        <rect x="4" y="4" width="208" height="56" rx="7" fill="#26282c" stroke={last === 'drive' ? BLUE : DIM} strokeWidth={last === 'drive' ? 3 : 1.5} />
        <Text x={108} y={26} text="RobotState" middle bold />
        <Text x={108} y={45} text="looks it up again every loop" middle />
        <rect x="222" y="4" width="104" height="56" rx="7" fill="#26282c" stroke={last === 'button' ? BLUE : DIM} strokeWidth={last === 'button' ? 3 : 1.5} />
        <Text x={274} y={26} text="A button" middle bold />
        <Text x={274} y={45} text={`picked spot ${spot}`} middle />
        {column(56, 'SCORE', score.hood, score.speed, last === 'drive')}
        {column(160, 'FEED', 35, 471, last === 'drive')}
        {column(274, 'FIXED_SHOTS', shot.hood, shot.speed, last === 'button')}
      </svg>
      <label className={s.slide}>
        <span>Drive</span>
        <input
          type="range"
          min={1.1}
          max={4.5}
          step={0.1}
          value={far}
          aria-label="Distance to the hub"
          aria-valuetext={`${far.toFixed(1)} meters`}
          onChange={(e) => {
            setFar(Number(e.target.value));
            setLast('drive');
          }}
        />
        <span className={s.reading}>{far.toFixed(1)} m</span>
      </label>
      <div className={s.controls}>
        {(['A', 'B'] as const).map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => {
              setSpot(b);
              setLast('button');
            }}
          >
            Fixed shot {b}
          </button>
        ))}
      </div>
      <p className={s.say} aria-live="polite">
        {last === 'drive'
          ? 'SCORE follows the robot. FEED asks every loop too, but its table has only one row so far. The fixed shot didn’t notice you moved.'
          : last === 'button'
            ? `The button handed over spot ${spot}’s numbers. They stay until another button is pressed.`
            : 'Drive the robot, then press a fixed shot.'}
      </p>
    </Frame>
  );
}

// A practice hood, not Horse's: heavy, so gravity shows. Angles are in degrees.
const HOOD = { kS: 0.15, stick: 0.2, kV: 0.04, kA: 0.006, kG: 1.5, lag: 0.03 };
const SECONDS = 4.8;
const MOVES: [number, number, string][] = [
  [0, 0, 'Put away'],
  [0.3, 30, 'Far shot'],
  [1.9, 14, 'Close shot'],
  [3.4, 0, 'Put away'],
];
const move = (t: number) => MOVES.filter(([from]) => t >= from).at(-1)!;
const goal = (t: number) => move(t)[1];

/** The same walk-through as every tuner, on this hood. */
const CAMERA = { heavy: 1 };
const STAGES: Stage[] = [
  { id: 'start', right: 'The plan goes to three angles. The hood stays down. Unlock the first gain.' },
  { id: 'kG', setup: 'This hood is heavy, and friction helps hold it. So it only floats once kG beats **both**. When it does, go back about **3 steps**.', good: [1.4, 1.6], low: 'The hood stays down. Too low looks the same as right, so keep going until it floats.', right: 'Nothing moves yet. But now the hood feels weightless, so any extra push will move it.', high: 'You’re at the edge or past it. Once it floats up by itself, kG is beating gravity and friction together. Take friction’s share back off.' },
  { id: 'kS', good: [0.05, 0.2], low: 'The hood doesn’t move, and it won’t until you pass friction. Keep going until it does.', right: 'Right on the edge. Now any extra push will move it.', high: 'It creeps a little each time the plan moves. That’s the edge. Go back until it just stops.' },
  { id: 'plan', check: steadyEnough(goal, SECONDS), until: 'kA', low: 'Look at the dashed **Planned speed**. It’s a triangle: speed up, then straight into slowing down. It never holds a speed. Lower **Max speed** until the top is flat for a good while.', right: 'The planned speed has a long, flat top. That’s the part to compare when you tune kV.', high: 'Now it’s so slow that it doesn’t arrive before the next move. Speed it up a little.' },
  { id: 'kV', good: [0.036, 0.044], low: 'It’s slower than the plan, so it stops short of the angle.', right: 'It stops near the right angle, but it’s late to every move.', high: 'It’s faster than the plan, so it goes past the angle.' },
  { id: 'kA', good: [0.004, 0.008], low: 'It’s late to every move.', right: 'The two lines nearly sit on top of each other.', high: 'It jumps ahead of the plan, and brakes too hard at the end.' },
  { id: 'fast', check: nearLimit(goal, SECONDS, 12), until: 'kI', right: 'Fast, with some room left. This is the speed to tune feedback at.', low: 'The motor has plenty left. Ask for more.', high: 'The plan alone takes nearly everything the motor has, so there’s nothing left for feedback. Ease off a little.' },
  { id: 'kP', setup: 'Now someone bolts a **camera** to the hood. kG is too low for the extra weight, so the hood sags.', base: CAMERA, good: [0.3, 0.7], low: 'It still sags. Watch the second shot, where it’s lowest.', right: 'Much closer, with some wobble. The next gain fixes that.', high: 'The motor’s push always arrives a little late, so a strong kP keeps overcorrecting. The hood swings up and down.' },
  { id: 'kD', setup: 'The camera is still on.', base: CAMERA, good: [0.04, 0.2], low: 'It wobbles after each move. No shot can go until it stops.', right: 'It settles right away. A shot could go much sooner.', high: 'The motor is working hard over tiny changes. Go higher, and it slams back and forth and the hood buzzes. Too much kD shakes too.' },
  { id: 'kI', setup: 'The hood still sits a little low. Can kI fix it?', base: CAMERA, good: [0, 0], right: 'A little low, but steady. Try raising kI. (The real fix is to raise kG for the new weight.)', high: 'It fixes the sag, then keeps pushing too long, so the hood drifts past the angle and back. The more kI, the bigger the swing. Put it back to `0`.' },
  { id: 'profile', right: 'The S-curve eases in, so the motor isn’t hit all at once, but the move can take a little longer. Raise the limits too, and see where the hood stops keeping up. That’s the whole process. Now try it on your own in the other tab.' },
];

/** Tune a heavy hood that moves between a far shot, a close shot and put away. */
export function HoodTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key } = useTuning({
    gains: { kS: { max: 1, step: 0.05 }, kV: { max: 0.12, step: 0.01 }, kA: { max: 0.02, step: 0.001 }, kG: { max: 3, step: 0.1 }, kP: { max: 4, step: 0.1 }, kI: { max: 4, step: 0.5 }, kD: { max: 0.5, step: 0.02 } },
    plan: { speed: { start: 80, max: 250, step: 10 }, acceleration: { start: 400, max: 2000, step: 100 }, jerk: { start: 8000, max: 40000, step: 1000 }, unit: '°' },
    stages: STAGES,
    rough: { speed: 200, acceleration: 400 },
  });
  const run = useMemo(
    () => simulate({ plant: v.heavy ? { ...HOOD, kG: HOOD.kG + 0.4 } : HOOD, gains: v, seconds: SECONDS, of: 'position', goal, profile, gravity: (at) => Math.cos(((at + 20) * Math.PI) / 180), stops: [0, 38] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
    [key],
  );
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      [
        { label: 'Where the plan and the hood are', min: -1, max: 40, height: 140, series: [{ name: 'Plan', unit: '°', goal: true, points: points((x) => x.goal) }, { name: 'Hood', unit: '°', points: points((x) => x.value) }] },
        { label: 'Motor volts', min: -13, max: 13, height: 90, series: [{ name: 'Battery limit', goal: true, points: [[0, 12], [SECONDS, 12]] as [number, number][] }, { name: 'Motor', unit: 'V', points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, profile, '°'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile is a new run
  }, [run]);
  return (
    <Simulator
      title="Tune a practice hood"
      guide={guide}
      steps={[
        { do: 'Raise `kG` until the hood creeps up by itself. Then go back **3** steps.', why: 'This hood is heavy, so it needs a push just to stay where it is. kG is that push. It creeps once kG beats gravity and friction together, so the right number is a little lower.' },
        { do: 'Set `kS` to `0.1`, then raise `kV` until the hood stops at about the same angle as the plan.', why: 'kS covers friction. kV turns the planned speed into volts. With too little, the hood is always slower than its plan and stops early.' },
        { do: 'Raise `kA` until the two lines sit on top of each other.', why: 'kA is the extra push to start and stop moving. Without it the hood is late to every move.' },
        { do: 'Set `kG` to `0`. Then try `kP` at `0.2`.', why: 'Nothing holds the hood up, so it sags. kP pulls it back, but it can only push when there’s an error, so it settles a few degrees low. Too low, and every shot is off.' },
        { do: 'Leave `kG` at `0` and try `kI` at `0.5`, then `2`.', why: 'kI adds up the sag until it’s gone, so it can fix what kP can’t. But it’s slow, it overshoots, and at 2 the hood swings back and forth. Getting kG right is better.' },
        { do: 'Put `kG` back and set `kI` to `0`. Set `kP` to `2`. Then raise `kD` until it’s calm.', why: 'The motor’s push always arrives a little late, so a strong kP keeps correcting an error that’s already gone. That’s the shaking. kD slows it down as it gets close.' },
        { do: 'Set `kP` to `1`. Set **Max speed** to `200` and **Max accel** to `1500`. Then switch to the **S-curve**.', why: 'The trapezoid asks for more than 12 volts can give, so the hood falls behind. The S-curve eases in, so the hood stays closer to its plan. On a real robot, check kP and kD again after you speed up.' },
      ]}
      example={['`kG` `1.8` creeps up, so use `1.5`.', '`kS` is `0.1`. `kV` `0.03` stops early. `0.04` is right.', '`kA` `0.006` lines up the curves.', '`kI` stays at `0`.', '`kP` `1` with `kD` `0.1` is quick and calm.']}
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
          note: profile.jerk ? 'The S-curve’s jerk is full one way, zero, or full the other way, so its acceleration ramps.' : 'The trapezoid’s acceleration jumps, so its jerk is a spike that runs off the graph.',
        }}
        say={(t) => `${sampleAt(run, t, SECONDS).value.toFixed(1)}°`}
        draw={(t) => {
          const now = sampleAt(run, t, SECONDS);
          return (
            <svg viewBox="0 0 330 160" className={sim.scene} role="img" aria-label="The practice hood sliding around the wheel. A yellow line shows where fuel would go, and a dashed line shows where the plan says it should go.">
              <g transform="translate(120 92)">
                <Launcher hood={now.value} plan={now.goal} aim />
              </g>
              <Text x={230} y={76} text={move(t)[2]} bold color="#fff" />
              <Text x={230} y={94} text={`goal ${goal(t)}°`} />
              <path d="M230 112h20" stroke={INK} strokeWidth="2" strokeDasharray="5 5" />
              <Text x={257} y={116} text="plan" />
              <path d="M231 130h20" stroke={FUEL} strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" />
              <Text x={257} y={134} text="hood" />
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
