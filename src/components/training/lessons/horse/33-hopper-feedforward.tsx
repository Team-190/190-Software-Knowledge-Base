import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { motionPlots } from '../../simulator/motionPlots';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';
import { useWheelTuning, wheelStages, type Mode } from './flywheel';
import { CONTACT, Launcher } from './shooter';

const GOAL = 150;
const GAP = 5;

/** The extra push needs two things at once: fuel going through, and a wheel that has really slowed down. */
export function WhenToPush(): JSX.Element {
  const [feeding, setFeeding] = useState<'on' | 'off'>('on');
  const [speed, setSpeed] = useState(148);
  const slow = speed < GOAL - GAP;
  const on = feeding === 'on';
  const push = on && slow;
  const x = (v: number) => 14 + ((v - 120) / 40) * 302;
  const test = (y: number, text: string, yes: boolean) => (
    <g transform={`translate(0 ${y})`}>
      <circle cx="26" cy="0" r="10" fill={yes ? GREEN : '#34373d'} stroke={yes ? '#9be3c0' : DIM} strokeWidth="1.5" />
      <path d={yes ? 'M21 0l4 4l7 -8' : 'M22 -4l8 8M30 -4l-8 8'} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      <Text x={44} y={4.5} text={text} bold={yes} color={yes ? '#fff' : INK} />
    </g>
  );
  return (
    <Frame>
      <Choice<'on' | 'off'> label="Hopper" options={[['on', 'Hopper running'], ['off', 'Hopper stopped']]} value={feeding} set={setFeeding} />
      <svg
        viewBox="0 0 330 196"
        className={s.art}
        role="img"
        aria-label="A speed scale for the flywheel with its goal at 150 radians per second and a line 5 below it. Underneath, two tests: is the hopper running, and is the wheel more than 5 below its goal? Only when both are true does the extra current turn on."
      >
        <rect x={x(120)} y="36" width={x(GOAL - GAP) - x(120)} height="20" fill={ORANGE} opacity="0.45" />
        <rect x={x(GOAL - GAP)} y="36" width={x(160) - x(GOAL - GAP)} height="20" fill="#34373d" />
        <rect x={x(120)} y="36" width={x(160) - x(120)} height="20" fill="none" stroke={INK} strokeWidth="2" />
        <Text x={x(132.5)} y={50} text="too slow" middle bold color="#fff" />
        <path d={`M${x(GOAL)} 28V62`} stroke="#fff" strokeWidth="3" />
        <Text x={x(GOAL) + 2} y={22} text="goal 150" bold />
        <path d={`M${x(GOAL - GAP)} 28V62`} stroke={ORANGE} strokeWidth="3" />
        <Text x={x(GOAL - GAP) - 2} y={22} text="5 below" end />
        <path d={`M${x(speed)} 58l-7 13h14z`} fill={BLUE} stroke="#fff" strokeWidth="1" />
        {test(98, 'the hopper is running', on)}
        <Text x={44} y={120} text="and" />
        {test(138, 'the wheel is too slow', slow)}
        <path d="M206 98H226V138H206M226 118H236" stroke={push ? BLUE : DIM} strokeWidth="2.5" fill="none" />
        <rect x="236" y="92" width="92" height="52" rx="7" fill={push ? '#1c5cab' : '#26282c'} stroke={push ? '#86b6ef' : DIM} strokeWidth="2" />
        <Text x={282} y={114} text="Extra current" middle />
        <Text x={282} y={132} text={push ? 'ON' : 'off'} middle bold color="#fff" />
        <Text x={165} y={182} text={`Wheel: ${speed} rad/s`} middle bold />
      </svg>
      <label className={s.slide}>
        <span>Slower</span>
        <input type="range" min={122} max={158} step={1} value={speed} aria-label="Wheel speed" aria-valuetext={`${speed} radians per second`} onChange={(e) => setSpeed(Number(e.target.value))} />
        <span>Faster</span>
      </label>
      <p className={s.say} aria-live="polite">
        {push ? 'Fuel just stole some speed. Push harder to get it back.' : on ? 'The wheel is close enough. The normal control can handle it.' : slow ? 'It’s slow, but nothing is going through. It’s probably still spinning up, so no extra push.' : 'Nothing to do.'}
      </p>
    </Frame>
  );
}

const SECONDS = 5;
const START = 0.3;
const goal = (t: number) => (t >= START ? GOAL : 0);
const FUEL_TIMES = [2, 2.35, 2.7, 3.05, 3.4, 3.75];
/** What to try with each kind of control. The gains mean different things, so the steps do too. */
const GUIDE: Record<Mode, { steps: { do: string; why: string }[]; example: string[] }> = {
  amps: {
    steps: [
      { do: 'Raise `kS` until the wheel just starts to turn, then go back one step.', why: 'kS covers friction. Getting a stopped wheel going takes a bit more than keeping it going, so stop just short.' },
      { do: 'Raise `kA` until the wheel keeps up with the ramp.', why: 'Amps are twist. More twist means the wheel speeds up faster, so with current, kA does the heavy lifting.' },
      { do: 'Raise `kV` a step at a time until the wheel holds its speed instead of slowing down.', why: 'Once it’s spinning, the wheel only needs enough twist to beat friction and air. That’s why kV is tiny here. With volts it’s the biggest part.' },
      { do: 'Try `kG` at `5`. Put it back to `0`.', why: 'A wheel has no weight to hold up. Watch what the extra amps do, though: the wheel never settles, it keeps speeding up. With amps there’s no natural top speed, so it’s feedback’s job to stop it.' },
      { do: 'Tick **Feed fuel**. Try `kP` at `0.5`, then `30`.', why: 'Feedforward doesn’t know fuel went through. Only feedback can see the drop. At 0.5 the wheel never gets back before the next one. At 30 the motor slams between full forward and full reverse.' },
      { do: 'Set `kP` to `20`, then try `kD` at `0.2`. Then put both back: `kP` `0.5`, `kD` `0`.', why: 'kD damps the shaking here. On a real wheel the speed reading is noisy, and kD amplifies noise, so most teams leave it at 0.' },
      { do: 'Try `kI` at `1`, then put it back to `0`.', why: 'kI keeps adding while the wheel is slow, and can’t let go fast enough, so the speed wanders up and down.' },
      { do: 'Set **Extra push** to `30`. Then set **Slow by** to `20`.', why: '**Slow by** is how far below its goal the wheel has to be before the push comes on. At 5, the wheel recovers before every ball without a jumpy kP. At 20, the help stops too early. This is the rule you’re about to write.' },
    ],
    example: ['`kS` `5.5` turns it, so use `5`.', '`kA` `0.2` follows the ramp.', '`kV` `0.01` slowly loses speed and `0.02` slowly gains it, so use `0.015`.', '`kG`, `kI` and `kD` stay at `0`.', '`kP` `0.5` with a `30` amp push when it’s `5` slow: back up to speed before every ball.'],
  },
  volts: {
    steps: [
      { do: 'Raise `kS` until the wheel just starts to turn, then go back one step.', why: 'kS covers friction. Getting a stopped wheel going takes a bit more than keeping it going, so stop just short.' },
      { do: 'Raise `kV` until the wheel levels off at the goal.', why: 'A spinning wheel needs steady volts to hold its speed, and more speed needs more volts. For a flywheel, kV does most of the work.' },
      { do: 'Raise `kA` until the wheel keeps up with the ramp.', why: 'Spinning up a heavy wheel takes extra. (Our robots’ flywheels have no ramp: the goal jumps straight to full speed, and the motor gives all it’s allowed.)' },
      { do: 'Try `kG` at `1`. Put it back to `0`.', why: 'A wheel weighs the same all the way around, so there’s nothing to hold up. kG just makes it too fast.' },
      { do: 'Tick **Feed fuel**. Try `kP` at `0.05`, then `3`.', why: 'Feedforward doesn’t know fuel went through. Only feedback can see the drop. At 0.05 the wheel never gets all the way back before the next one. At 3 the motor slams between full forward and full reverse.' },
      { do: 'Set `kP` to `2`, then try `kD` at `0.02`. Then put both back: `kP` `0.05`, `kD` `0`.', why: 'kD damps the shaking here. On a real wheel the speed reading is noisy, and kD amplifies noise, so most teams leave it at 0.' },
      { do: 'Try `kI` at `0.5`, then put it back to `0`.', why: 'kI fills in the drop, but keeps what it added up, so the wheel ends up running too fast.' },
      { do: 'Set **Extra push** to `3`. Then set **Slow by** to `20`.', why: '**Slow by** is how far below its goal the wheel has to be before the push comes on, so it recovers in time without a jumpy kP. Wait until it’s 20 slow, and the help stops too early.' },
    ],
    example: ['`kS` `0.6` turns it, so use `0.5`.', '`kV` `0.028` levels off right at the goal, because `kS` is covering part of it.', '`kA` `0.02` follows the ramp.', '`kG`, `kI` and `kD` stay at `0`.', '`kP` `0.05` with a `3` volt push when it’s `5` slow: back up to speed before every ball.'],
  },
};

/** Tune a wheel that fuel keeps slowing down, and the extra push that helps it recover. */
export function FlywheelTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key, mode, kind, picker } = useWheelTuning(({ push, unit }) => ({ checks: { feeding: 'Feed fuel' }, more: { push: { label: 'Extra push', start: 0, unit, ...push }, below: { label: 'Slow by', start: GAP, max: 40, step: 1, unit: 'rad/s' } } }), (m) => wheelStages(m, { feeding: 1 }));
  const feeding = v.feeding === 1;
  const times = feeding ? FUEL_TIMES : [];
  const run = useMemo(() => {
    const last = FUEL_TIMES.at(-1)! + 0.35;
    let angle = 0;
    return simulate({
      plant: kind.plant,
      limit: kind.limit,
      gains: v,
      seconds: SECONDS,
      of: 'velocity',
      goal,
      profile,
      loads: times.map((t) => ({ from: t, to: t + CONTACT, volts: kind.steal })),
      boost: ({ t, goal: want, velocity }) => (feeding && t >= FUEL_TIMES[0] && t < last && velocity < want - v.below ? v.push : 0),
    }).map((x) => ({ ...x, angle: (angle += x.velocity * 0.02) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
  }, [key]);
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    return [
      [
        { label: 'How fast the plan and the wheel turn', min: 0, max: 200, height: 140, series: [{ name: 'Plan', unit: 'rad/s', goal: true, points: points((x) => x.goal) }, { name: 'Wheel', unit: 'rad/s', points: points((x) => x.value) }] },
        { label: kind.plot.label, min: -kind.limit * 1.08, max: kind.limit * 1.08, height: 90, series: [{ name: kind.plot.line, goal: true, points: [[0, kind.limit], [SECONDS, kind.limit]] as [number, number][] }, { name: 'Motor', unit: kind.unit, points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, { ...profile, velocity: GOAL }, 'rad', 'velocity'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile is a new run
  }, [run]);
  return (
    <Simulator
      title="Tune a practice flywheel"
      guide={guide}
      first={picker}
      steps={GUIDE[mode].steps}
      example={GUIDE[mode].example}
    >
      <Bench
        wide
        seconds={SECONDS}
        run={key}
        plots={plots}
        more={{
          title: 'Speed, acceleration and jerk, as % of their limits',
          plots: motion,
          note: profile.jerk ? 'The S-curve’s acceleration ramps up and down, so jerk stays inside its limit.' : 'The straight ramp’s acceleration jumps on and off, so its jerk is a spike that runs off the graph.',
        }}
        say={(t) => `${sampleAt(run, t, SECONDS).value.toFixed(0)} rad/s`}
        draw={(t) => {
          const now = sampleAt(run, t, SECONDS);
          return (
            <svg viewBox="0 0 330 160" className={sim.scene} role="img" aria-label="The practice flywheel. Fuel goes around it and slows it down each time.">
              {/* The real thing is a blur; this is slow enough to see it slow down. */}
              <g transform="translate(140 92)">
                <Launcher hood={18} turn={now.angle * 3.2} fuel={times.map((at) => t - at)} />
              </g>
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
