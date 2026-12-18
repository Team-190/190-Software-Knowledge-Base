import { useState, type JSX } from 'react';
import { BLUE, FieldBack, ORANGE, px, py, RobotTop, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

/** The lap it drives, by angle. */
const spot = (a: number): Point => ({ x: 8.27 + 5.2 * Math.cos(a), y: 4.03 + 2.3 * Math.sin(a) });
const facing = (a: number) => (Math.atan2(2.3 * Math.cos(a), -5.2 * Math.sin(a)) * 180) / Math.PI;
type Drive = { a: number; guess: Point; slip: number; steps: Point[]; since: number };
const START: Drive = { a: -Math.PI / 2, guess: spot(-Math.PI / 2), slip: 0, steps: [spot(-Math.PI / 2)], since: 0 };
/** How far it rolls between footprints. */
const STRIDE = 0.7;

function roll(now: Drive, by: number): Drive {
  let { a, guess, slip, steps, since } = now;
  for (let left = by; left > 1e-9; left -= 0.02) {
    const d = Math.min(left, 0.02);
    const before = spot(a);
    a += d / Math.hypot(5.2 * Math.sin(a), 2.3 * Math.cos(a));
    const after = spot(a);
    // While a wheel slips it rolls farther than the robot goes, and odometry only sees the rolling.
    const k = slip > 0 ? 2.1 : 1;
    guess = { x: guess.x + (after.x - before.x) * k, y: guess.y + (after.y - before.y) * k };
    slip = Math.max(0, slip - d);
    since += d;
    if (since >= STRIDE) {
      since = 0;
      steps = [...steps.slice(-34), guess];
    }
  }
  return { a, guess, slip, steps, since };
}

/** Odometry adds up steps. One slipped step, and every later one is off by the same amount. */
export function AddingSteps(): JSX.Element {
  const [now, setNow] = useState(START);
  const box = useFrames((dt) => setNow((x) => roll(x, dt * 1.9)));
  const real = spot(now.a);
  const off = Math.hypot(real.x - now.guess.x, real.y - now.guess.y);
  const slip = () => setNow((x) => roll({ ...x, slip: 0.7 }, calm() ? 2 : 0));
  return (
    <Frame box={box}>
      <div role="img" aria-label="The field from above. The robot drives laps. Dots show each step odometry adds up, and a dashed robot shows where odometry thinks the robot is. After a wheel slips, the dashed robot stays away from the real one for good." style={{ width: '100%', display: 'grid', justifyItems: 'center' }}>
        <FieldBack className={s.art}>
          {now.steps.map((p, i) => (
            <circle key={i} cx={px(p.x)} cy={py(p.y)} r="2.5" fill={ORANGE} opacity={0.25 + (0.75 * i) / now.steps.length} />
          ))}
          <RobotTop x={px(real.x)} y={py(real.y)} heading={facing(now.a)} size={11} />
          <RobotTop x={px(now.guess.x)} y={py(now.guess.y)} heading={facing(now.a)} size={11} ghost />
          <Text x={px(8.27)} y={py(4.4)} text="blue: the real robot" middle color={BLUE} bold />
          <Text x={px(8.27)} y={py(3.4)} text="dashed: where odometry thinks it is" middle color={ORANGE} bold />
        </FieldBack>
      </div>
      <p className={s.big}>
        {off.toFixed(1)} m <span>off</span>
      </p>
      <div className={s.controls}>
        <button type="button" onClick={slip}>
          Slip a wheel
        </button>
        <button type="button" onClick={() => setNow(START)}>
          Start over
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {off < 0.05 ? 'Every step so far was measured right, so they add up to the right place.' : 'The wheel rolled, but the robot didn’t go as far. Driving more never fixes it, because each new step is added to a wrong place.'}
      </p>
    </Frame>
  );
}
