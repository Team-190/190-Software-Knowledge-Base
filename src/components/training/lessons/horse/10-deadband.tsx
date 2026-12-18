import { useState, type JSX } from 'react';
import { BLUE, DIM, ORANGE, RobotTop, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Stick } from './drive';

const DEAD = 0.1; // the team's, on every robot so far
/** Where a worn stick really sits when nobody touches it. */
const REST: Point = { x: 0.05, y: 0.06 };

/** Push a stick and see how fast the robot goes, with and without the two fixes. */
export function CreepingRobot({ top = 4.39, square = true }: { /** The robot's full speed, in m/s. Horse's if not given. */ top?: number; /** Whether squaring can be turned on, too. */ square?: boolean }): JSX.Element {
  const [at, setAt] = useState(REST);
  const [dead, setDead] = useState(false);
  const [squared, setSquared] = useState(false);
  const [far, setFar] = useState(0);
  const shape = (push: number) => {
    const past = dead ? Math.max(0, (push - DEAD) / (1 - DEAD)) : push;
    return squared ? past * past : past;
  };
  const push = Math.hypot(at.x, at.y);
  const speed = shape(push) * top;
  const box = useFrames((dt) => speed && setFar((f) => (f + speed * dt * 26) % 330));
  const [x, y] = [(v: number) => 176 + v * 140, (v: number) => 138 - v * 108];
  const resting = at === REST;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="A joystick, a graph of robot speed against how far the stick is pushed, and the robot driving. Let go of, the stick rests slightly off center, so without a deadband the robot creeps.">
        <Stick x={70} y={84} r={44} at={at} set={setAt} release={() => setAt(REST)} label="Joystick" />
        <Text x={70} y={22} text="push me, then let go" middle />
        <Text x={70} y={158} text={`pushed ${Math.round(push * 100)}%`} middle bold />
        <path d={`M${x(0)} ${y(1)}V${y(0)}H${x(1)}`} fill="none" stroke={DIM} strokeWidth="2" />
        {dead && <rect x={x(0)} y={y(1)} width={x(DEAD) - x(0)} height={y(0) - y(1)} fill={ORANGE} opacity="0.22" />}
        <path d={Array.from({ length: 101 }, (_, i) => `${i ? 'L' : 'M'}${x(i / 100).toFixed(1)} ${y(shape(i / 100)).toFixed(1)}`).join('')} fill="none" stroke={BLUE} strokeWidth="2.5" />
        <circle cx={x(push)} cy={y(shape(push))} r="6" fill={BLUE} stroke="#fff" strokeWidth="2" />
        <Text x={x(0)} y={y(1) - 10} text="speed" />
        <Text x={x(1)} y={y(0) + 16} text="push" end />
        {dead && <Text x={x(0)} y={y(0) + 16} text="deadband" color={ORANGE} bold />}
        <path d="M0 216H330" stroke={DIM} strokeWidth="1.5" />
        <RobotTop x={far} y={194} heading={0} size={13} />
        <RobotTop x={far - 330} y={194} heading={0} size={13} />
        <RobotTop x={far + 330} y={194} heading={0} size={13} />
      </svg>
      <p className={s.big}>
        {speed.toFixed(2)} <span>m/s</span>
      </p>
      <div className={s.controls}>
        <Check label="Deadband" on={dead} set={setDead} />
        {square && <Check label="Square it" on={squared} set={setSquared} />}
      </div>
      <p className={s.say} aria-live="polite">
        {resting
          ? dead
            ? 'Nobody is touching the stick, and the robot stays put.'
            : squared
              ? 'Squaring makes the creep smaller, but it’s still there.'
              : 'Nobody is touching the stick, but it doesn’t rest exactly in the middle. The robot creeps.'
          : squared
            ? 'A half push gives much less than half speed, so it’s easy to go slowly. A full push is still full speed.'
            : 'Half a push is about half speed.'}
      </p>
    </Frame>
  );
}
