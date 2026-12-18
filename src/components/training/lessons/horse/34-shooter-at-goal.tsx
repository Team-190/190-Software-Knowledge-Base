import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { sampleAt } from '../../simulator/Bench';
import { motionPlots } from '../../simulator/motionPlots';
import type { Stage } from '../../simulator/guide';
import Simulator from '../../simulator/Simulator';
import sim from '../../simulator/simulator.module.css';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';
import { useWheelTuning, wheelStages, type Mode } from './flywheel';
import { CONTACT, Launcher } from './shooter';

/** The first shot of a match, a moment at a time. The hood and wheel goals are made up. */
const MOMENTS = [
  { name: 'The button was just pressed', applied: 'STOW', wheel: [0, 0], hood: [0.5, 0.5] },
  { name: 'periodic() ran', applied: 'SCORE', wheel: [0, 150], hood: [0.5, 20] },
  { name: 'Spinning up', applied: 'SCORE', wheel: [80, 150], hood: [16, 20] },
  { name: 'Almost there', applied: 'SCORE', wheel: [125, 150], hood: [20, 20] },
  { name: 'Up to speed', applied: 'SCORE', wheel: [150, 150], hood: [20, 20] },
] as const;
/** How close counts, for the wheel and the hood. Feeding is less picky. */
const CLOSE = { score: [1, 1], feed: [36, 6] };

/** Step through the first shot and see which checks pass. The first check catches a lie at the very start. */
export function ReadyChecks(): JSX.Element {
  const [i, setI] = useState(0);
  const [kind, setKind] = useState<'score' | 'feed'>('score');
  const now = MOMENTS[i];
  const asked = kind === 'score' ? 'SCORE' : 'FEED';
  const applied = now.applied === 'STOW' ? 'STOW' : asked;
  const same = asked === applied;
  const [wheel, hood] = ([now.wheel, now.hood] as const).map(([at, want], k) => Math.abs(at - want) <= CLOSE[kind][k]);
  const ready = same && wheel && hood;
  const mark = (y: number, yes: boolean) => (
    <g transform={`translate(20 ${y})`}>
      <circle r="11" fill={yes ? GREEN : '#34373d'} stroke={yes ? '#9be3c0' : DIM} strokeWidth="1.5" />
      <path d={yes ? 'M-5 0l4 4l7 -8' : 'M-4 -4l8 8M4 -4l-8 8'} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
  const bar = (y: number, name: string, [at, want]: readonly [number, number], close: number, full: number, unit: string) => {
    const x = (v: number) => 112 + (Math.max(0, Math.min(full, v)) / full) * 206;
    const [a, b] = [Math.min(x(want - close), x(want) - 4), Math.max(x(want + close), x(want) + 4)];
    return (
      <g>
        <Text x={42} y={y - 2} text={name} bold />
        <Text x={42} y={y + 14} text={`${at}${unit}`} />
        <rect x="108" y={y - 9} width="214" height="18" rx="4" fill="#141516" stroke={DIM} strokeWidth="1.5" />
        <rect x={a} y={y - 8} width={b - a} height="16" fill={GREEN} opacity="0.6" />
        <path d={`M${x(at)} ${y - 13}V${y + 13}`} stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </g>
    );
  };
  return (
    <Frame>
      <Choice<'score' | 'feed'> label="What the shot is for" options={[['score', 'Scoring'], ['feed', 'Feeding']]} value={kind} set={setKind} />
      <svg
        viewBox="0 0 330 216"
        className={s.art}
        role="img"
        aria-label="Three checks for one moment of the first shot: whether the goal that was asked for has been applied, whether the wheel's speed is inside the green window around its goal, and whether the hood is inside its window. Below them, whether the shooter is ready. Feeding has wider windows than scoring."
      >
        <Text x={165} y={16} text={now.name} middle bold color="#fff" />
        {mark(50, same)}
        <Text x={42} y={46} text="Goal" bold />
        <Text x={42} y={62} text="applied?" />
        {(
          [
            ['asked for', asked, 108],
            ['applied', applied, 219],
          ] as const
        ).map(([k, name, x]) => (
          <g key={k}>
            <rect x={x} y="30" width="103" height="40" rx="5" fill={name === 'STOW' ? '#34373d' : '#1c3f6b'} stroke={name === 'STOW' ? DIM : BLUE} strokeWidth="1.5" />
            <Text x={x + 51.5} y={46} text={k} middle />
            <Text x={x + 51.5} y={62} text={name} middle bold color="#fff" />
          </g>
        ))}
        {mark(98, wheel)}
        {bar(98, 'Wheel', now.wheel, CLOSE[kind][0], 170, ' rad/s')}
        {mark(142, hood)}
        {bar(142, 'Hood', now.hood, CLOSE[kind][1], 30, '°')}
        <rect x="8" y="172" width="314" height="38" rx="7" fill={ready ? '#1f7a53' : '#26282c'} stroke={ready ? '#9be3c0' : DIM} strokeWidth="2" />
        <Text x={165} y={196} text={ready ? 'Ready: send the fuel' : 'Not ready: hold the fuel'} middle bold color="#fff" />
      </svg>
      <div className={s.controls}>
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)}>
          Back
        </button>
        <button type="button" onClick={() => setI((i + 1) % MOMENTS.length)}>
          {i === MOMENTS.length - 1 ? 'Start over' : 'Next moment'}
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {i === 0
          ? 'The wheel is stopped, and its old goal is “stopped”. Two checks pass by accident. Only the first one knows the new goal isn’t in yet.'
          : ready
            ? kind === 'feed' && i < 4
              ? 'Good enough for feeding. The fuel only has to land near a teammate.'
              : 'Everything agrees. Now the fuel can go.'
            : i === 1
              ? 'Now the goals are real, and the shooter is nowhere near them.'
              : 'Still on the way. The white line has to be inside the green.'}
      </p>
    </Frame>
  );
}

const GOAL = 150;
const START = 0.3;
const SECONDS = 5;
const goal = (t: number) => (t >= START ? GOAL : 0);
const FULL = 8;
const APART = 0.3; // the roller floor can't send fuel faster than this
const GOOD = 6; // within this many rad/s, it goes in

const TIMER = [2, 0.35]; // when the walk-through sends its first fuel, and how far apart
/** The wheel's walk-through, and then this lesson's own step: the window. */
const stagesOf = (mode: Mode): Stage[] => [
  ...wheelStages(mode, { timer: 1 }, false),
  {
    id: 'window',
    of: 'within',
    setup: 'Now fuel waits until the wheel is inside the window.',
    good: [1, 6],
    low: 'At `0` the wheel is never close enough, so nothing gets shot.',
    right: 'Every shot goes in. A well-tuned wheel is back in the window quickly, so a small window hardly costs any time. That’s the whole process. Now try it on your own in the other tab.',
    high: 'Fuel goes while the wheel is still spinning up, so the first shot misses. Make the window smaller.',
  },
];

/** Fuel waits until the wheel is "ready". How close should ready be? */
export function ReadyTuner(): JSX.Element {
  const { values: v, profile, panel, guide, key, mode, kind, picker } = useWheelTuning(() => ({ more: { within: { label: 'Window', start: 40, min: 0, max: 60, step: 1, unit: 'rad/s' } } }), stagesOf, {
    amps: { kS: 3, kA: 0.2, kP: 1 },
    volts: { kS: 0.3, kV: 0.028, kA: 0.02, kP: 0.05 },
  });
  const fixed = mode === 'amps' ? { kV: '0.03', kP: '2' } : { kV: '0.03', kP: '0.1' };
  // Until the walk-through gets to the window, it's only about the wheel: fuel comes on a timer, or not at all.
  const untimed = !guide.open || guide.stages[guide.at].id === 'window';
  const { run, shots } = useMemo(() => {
    const sent: { t: number; good: boolean }[] = [];
    let angle = 0;
    const all = simulate({
      plant: kind.plant,
      limit: kind.limit,
      gains: v,
      seconds: SECONDS,
      of: 'velocity',
      goal,
      profile,
      load: ({ t, velocity }) => {
        const last = sent.at(-1)?.t ?? -1;
        const ready = untimed ? t >= START && Math.abs(GOAL - velocity) <= v.within && t >= last + APART - 1e-9 : v.timer === 1 && t >= TIMER[0] + sent.length * TIMER[1] - 1e-9;
        if (ready && sent.length < (untimed ? FULL : 6)) sent.push({ t, good: Math.abs(GOAL - velocity) <= GOOD });
        return t < (sent.at(-1)?.t ?? -1) + CONTACT - 1e-9 ? kind.steal : 0;
      },
    });
    return { run: all.map((x) => ({ ...x, angle: (angle += x.velocity * 0.02) })), shots: sent };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every value
  }, [key]);
  const [plots, motion] = useMemo(() => {
    const points = (of: (x: (typeof run)[number]) => number) => run.map((x) => [x.t, of(x)] as [number, number]);
    const edge = (by: number) => ({ goal: true, points: [[START, GOAL + by], [SECONDS, GOAL + by]] as [number, number][], unit: 'rad/s' });
    return [
      [
        {
          label: untimed ? 'Wheel speed, and the window that counts as ready' : 'How fast the plan and the wheel turn',
          min: untimed ? 80 : 0,
          max: untimed ? 215 : 200,
          height: 140,
          series: [...(untimed ? [{ name: 'Ready window', ...edge(v.within) }, { name: 'Ready window, other side', unlisted: true, ...edge(-v.within) }] : [{ name: 'Plan', unit: 'rad/s', goal: true, points: points((x) => x.goal) }]), { name: 'Wheel', unit: 'rad/s', points: points((x) => x.value) }],
        },
        { label: kind.plot.label, min: -kind.limit * 1.08, max: kind.limit * 1.08, height: 90, series: [{ name: kind.plot.line, goal: true, points: [[0, kind.limit], [SECONDS, kind.limit]] as [number, number][] }, { name: 'Motor', unit: kind.unit, points: points((x) => x.volts) }] },
      ],
      motionPlots(run, goal, { ...profile, velocity: GOAL }, 'rad', 'velocity'),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new profile or window is a new run
  }, [run]);
  return (
    <Simulator
      title="How close is ready?"
      guide={guide}
      first={picker}
      steps={[
        { do: 'Watch first. This wheel isn’t quite tuned, and its ready **Window** is `40` on each side. How many go in?', why: 'A window of 40 says yes while the wheel is still spinning up, and again right after each shot slows it down. Almost every shot leaves too slowly.' },
        { do: 'Set **Window** to `1`.', why: 'Now it’s too picky. This wheel settles a few rad/s low, so after the first shot it’s never ready again. The robot sits there holding its fuel.' },
        { do: 'Try `5`.', why: 'Everything it shoots goes in, but it waits a long time between shots, because the wheel is slow to recover.' },
        { do: `Now fix the wheel. Set \`kV\` to \`${fixed.kV}\`, then \`kP\` to \`${fixed.kP}\`.`, why: 'A better-tuned wheel gets back inside the window sooner. Readiness and tuning go together: the window decides how good a shot is, and the gains decide how fast you get there.' },
        { do: 'Try `2`, then `20`. Which would you pick for scoring? For passing to a teammate?', why: 'At 2 every shot is close to perfect. At 20 the first one leaves before the wheel is up to speed. Scoring needs a small window. Feeding can use a big one.' },
        { do: 'Change anything else you like. Can you get all 8 in faster?', why: 'Try more kP, or a higher max acceleration so the wheel starts sooner. kG, kI and kD aren’t much help on a flywheel.' },
      ]}
      example={['A window of `40`: 8 shots, and almost none go in.', '`1`: one shot, then it waits forever.', '`5`: fewer shots, but they go in.', `\`kV\` \`${fixed.kV}\`, \`kP\` \`${fixed.kP}\`, window \`2\`: all 8 go in.`]}
    >
      <Bench
        wide
        seconds={SECONDS}
        run={key}
        plots={plots}
        more={{
          title: 'Speed, acceleration and jerk, as % of their limits',
          plots: motion,
          note: 'This is the plan for spinning up. Our robots skip it and ask for full speed right away.',
        }}
        say={(t) => {
          const gone = shots.filter((x) => x.t <= t);
          return `${gone.filter((x) => x.good).length} in, ${gone.filter((x) => !x.good).length} missed`;
        }}
        draw={(t) => {
          const now = sampleAt(run, t, SECONDS);
          const gone = shots.filter((x) => x.t <= t);
          const ready = t >= START && Math.abs(GOAL - now.velocity) <= v.within;
          return (
            <svg viewBox="0 0 330 176" className={sim.scene} role="img" aria-label="Fuel waiting under the practice shooter. Each piece goes when the light says ready, and is marked as in or missed.">
              <g transform="translate(120 92)">
                <Launcher hood={18} turn={now.angle * 3.2} fuel={gone.map((x) => t - x.t)} />
              </g>
              {untimed && <circle cx="222" cy="72" r="10" fill={ready ? GREEN : '#34373d'} stroke={ready ? '#9be3c0' : DIM} strokeWidth="2" />}
              {untimed && <Text x={238} y={76.5} text={ready ? 'ready' : 'not ready'} bold color={ready ? '#fff' : INK} />}
              {Array.from({ length: FULL }, (_, i) => {
                const x = 214 + (i % 4) * 28;
                const y = 110 + Math.floor(i / 4) * 28;
                const shot = gone[i];
                return (
                  <g key={i} transform={`translate(${x} ${y})`}>
                    <circle r="10" fill={shot ? '#26282c' : FUEL} stroke={shot ? (shot.good ? GREEN : ORANGE) : 'none'} strokeWidth="2" />
                    {shot && <path d={shot.good ? 'M-5 0l4 4l7 -8' : 'M-4 -4l8 8M4 -4l-8 8'} stroke={shot.good ? '#9be3c0' : ORANGE} strokeWidth="2.5" fill="none" strokeLinecap="round" />}
                  </g>
                );
              })}
            </svg>
          );
        }}
      >
        {panel}
      </Bench>
    </Simulator>
  );
}
