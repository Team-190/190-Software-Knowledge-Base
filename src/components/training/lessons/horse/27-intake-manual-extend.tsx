import { useRef, useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { IntakeSide, OUT, toward } from './intake';

type State = 'INTAKE' | 'STOW' | 'MANUAL_EXTEND';
type Robot = { state: State; reached: boolean; at: number };
/** [how far, seconds held]: what the driver's finger does. */
const SQUEEZES: Record<string, [number, number]> = { 'Half squeeze': [0.5, 1.3], 'Quick full squeeze': [1, 0.55], 'Long full squeeze': [1, 2] };
const SAY: Record<string, string> = {
  'Half squeeze': 'The trigger never asked for all the way in. Both intakes go back out, which is right.',
  'Quick full squeeze': 'The driver let go before the intake got there. Only the one that remembers the squeeze finishes the job.',
  'Long full squeeze': 'The intake got all the way in while the trigger was held, so it switched to STOW. Both stay in.',
};
const SPEED = 0.22; // meters a second: slowed down, so there's time to watch
const NEAR = 0.01; // the robot's own threshold
const END = 4;
const START: Robot = { state: 'INTAKE', reached: false, at: OUT };
const finger = ([far, held]: [number, number], t: number) => far * Math.max(0, Math.min(1, t / 0.25, (held + 0.5 - t) / 0.25));

/** One loop of the robot's code for one intake, with or without the memory. */
function loop(r: Robot, trigger: number, remembers: boolean, dt: number): Robot {
  let { state, reached } = r;
  if (trigger > 0 && state === 'INTAKE') state = 'MANUAL_EXTEND';
  const asks = (1 - trigger) * OUT <= NEAR;
  reached = state === 'MANUAL_EXTEND' && (reached || asks);
  if (state === 'MANUAL_EXTEND' && asks && r.at <= NEAR) state = 'STOW';
  if (state === 'MANUAL_EXTEND' && trigger === 0) state = remembers && reached ? 'STOW' : 'INTAKE';
  const goal = state === 'STOW' ? 0 : state === 'INTAKE' ? OUT : (1 - trigger) * OUT;
  return { state, reached, at: toward(r.at, goal, SPEED * dt) };
}

/** The same squeeze, twice: an intake that remembers the trigger asked for stow, and one that forgets. */
export function Remembering(): JSX.Element {
  const [play, setPlay] = useState<{ name: string; t: number }>();
  const [robots, setRobots] = useState<[Robot, Robot]>([START, START]);
  const now = useRef(robots);
  const run = (from: number, to: number, name: string) => {
    for (let t = from; t < to - 1e-9; t += 0.02) {
      const trigger = finger(SQUEEZES[name], t);
      // Once the squeeze is over, a fresh press would be needed to leave STOW or INTAKE.
      now.current = now.current.map((r, i) => loop(r, trigger, i === 0, 0.02)) as [Robot, Robot];
    }
    setRobots(now.current);
  };
  const start = (name: string) => {
    now.current = [START, START];
    if (calm()) run(0, END, name);
    else setRobots(now.current);
    setPlay({ name, t: calm() ? END : 0 });
  };
  const box = useFrames((dt) => {
    if (!play || play.t >= END) return;
    const steps = Math.round((play.t + dt) / 0.02) * 0.02;
    run(Math.round(play.t / 0.02) * 0.02, steps, play.name);
    setPlay({ ...play, t: Math.min(END, play.t + dt) });
  });
  const trigger = play ? finger(SQUEEZES[play.name], play.t) : 0;
  const row = (r: Robot, y: number, name: string, color: string) => (
    <g transform={`translate(0 ${y})`}>
      <Text x={4} y={12} text={name} bold />
      <Text x={326} y={12} text={r.state} end bold color={r.state === 'STOW' ? color : INK} />
      <g transform="translate(0 6)">
        <IntakeSide out={r.at} />
      </g>
    </g>
  );
  return (
    <Frame box={box}>
      <svg
        viewBox="0 0 330 244"
        className={s.art}
        role="img"
        aria-label="The same trigger squeeze on two intakes, one that remembers the trigger asked for stow and one that forgets. After a half squeeze both go back out. After a quick full squeeze, the one that remembers keeps going in to STOW, and the one that forgets turns around and goes back out. After a long full squeeze, both reach stow and stay in."
      >
        <Text x={4} y={19} text="Trigger" />
        <rect x="56" y="8" width="200" height="14" rx="7" fill="#141516" stroke={DIM} />
        <rect x="56" y="8" width={200 * trigger} height="14" rx="7" fill={BLUE} />
        <Text x={264} y={19} text={trigger > 0 ? 'squeezed' : 'let go'} />
        {row(robots[0], 40, 'Remembers', GREEN)}
        {row(robots[1], 146, 'Forgets', GREEN)}
      </svg>
      <div className={s.controls}>
        {Object.keys(SQUEEZES).map((name) => (
          <button key={name} type="button" onClick={() => start(name)}>
            {name}
          </button>
        ))}
      </div>
      <p className={s.say} aria-live="polite">
        {!play ? 'Squeezing the trigger pulls the intake in. Try each squeeze.' : play.t >= END ? SAY[play.name] : trigger > 0 ? 'Squeezing…' : 'Let go.'}
      </p>
    </Frame>
  );
}
