import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Arm, Side } from '../doomspiral/climber';

const GOAL = 100;
const CLOSE = 8;
const rad = (d: number) => (d * Math.PI) / 180;
/** The arm's angle minus the goal is negative on the way up, and every negative number is less than the tolerance. */
export function BelowIsNotThere(): JSX.Element {
  const [arm, setArm] = useState(20);
  const [abs, setAbs] = useState(false);
  const off = arm - GOAL;
  const yes = (abs ? Math.abs(off) : off) < CLOSE;
  const really = Math.abs(off) < CLOSE;
  const c = [150, 112];
  const p = (a: number, r: number) => `${c[0] + r * Math.cos(rad(a))} ${c[1] - r * Math.sin(rad(a))}`;
  return (
    <Frame>
      <svg viewBox="0 0 330 168" className={s.art} role="img" aria-label="The climber arm with a green wedge around its goal. Below is the arm's angle minus the goal, and whether that's less than the tolerance.">
        <Side x={144} y={160} />
        <path d={`M${c.join(' ')}L${p(GOAL - CLOSE, 68)}A68 68 0 0 0 ${p(GOAL + CLOSE, 68)}Z`} fill={GREEN} fillOpacity="0.35" />
        <Arm x={c[0]} y={c[1]} angle={arm} color={really ? GREEN : BLUE} long={45} />
        <Text x={6} y={22} text={`arm − goal = ${off}°`.replace('-', '−')} />
        <Text x={6} y={42} text={`${abs ? Math.abs(off) : off} < ${CLOSE} ?`.replace('-', '−')} color={INK} />
        <Text x={6} y={64} text={`atGoal(): ${yes}`} bold color={yes === really ? '#9be3c0' : ORANGE} />
      </svg>
      <Slide name="Arm" min={0} max={160} value={arm} set={setArm} says={`${arm}°`} />
      <div className={s.controls}>
        <Check label="Ignore the minus sign" on={abs} set={setAbs} />
      </div>
      <Say>{yes === really ? (really ? 'Inside the green part, so it’s there.' : 'Not there yet, and it knows.') : `${off}° is less than ${CLOSE}°, so it says it’s there. It’s nowhere near!`.replace('-', '−')}</Say>
    </Frame>
  );
}
