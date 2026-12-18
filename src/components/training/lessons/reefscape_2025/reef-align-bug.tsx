import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

type Reset = 'field' | 'here';
const AWAY = 1; // m from the post when the align starts
const WRONG = 3.5; // m: where the plan starts when it's reset to a number from another frame (made up)
const SPEED = 2; // the plan's top speed, m/s

/** A profiled controller's plan starts wherever it was reset to. Reset it to a number from another frame, and the robot follows the plan out there first. */
export function PlanStartsThere(): JSX.Element {
  const [reset, setReset] = useState<Reset>('field');
  const [t, setT] = useState(0);
  const box = useFrames((dt) => setT((x) => (x > 4.5 ? 0 : x + dt)));
  const start = reset === 'here' ? AWAY : AWAY + WRONG;
  const planAt = (u: number) => Math.max(0, start - SPEED * Math.max(0, u - 0.5));
  const plan = planAt(t);
  // The robot chases the plan, a little behind it.
  let robot = AWAY;
  let far = AWAY;
  for (let u = 0; u < 4.5; u += 0.02) {
    const r = robot;
    const next = r + (planAt(u) - r) * 0.12;
    if (u < t) robot = next;
    far = Math.max(far, next);
    if (u >= t) {
      // keep going only to find the farthest point
      let x = next;
      for (let w = u + 0.02; w < 4.5; w += 0.02) far = Math.max(far, (x = x + (planAt(w) - x) * 0.12));
      break;
    }
  }
  const Y = (d: number) => 30 + d * 37;
  return (
    <Frame box={box}>
      <Choice<Reset> label="The plan is reset to" options={[['field', 'The robot’s field x'], ['here', 'Where calculate thinks it is']]} value={reset} set={(v) => { setReset(v); setT(0); }} />
      <svg viewBox="0 0 330 240" className={s.art} role="img" aria-label="Seen from above, the reef at the top and the robot below the post. A dashed square shows the controller's plan. It starts at the robot, or several meters further from the reef, and the robot follows it.">
        <rect x="80" y="8" width="170" height="12" rx="3" fill="#5a5d63" />
        <circle cx={165} cy={Y(0)} r="6" fill={GREEN} />
        <rect x={150} y={Y(plan) - 15} width="30" height="30" rx="4" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 4" />
        <RobotTop x={165} y={Y(robot)} heading={90} size={13} />
        <Text x={190} y={Y(plan) + 4} text="plan" color={INK} />
        <Text x={6} y={234} text={`farthest from the post: ${far.toFixed(1)} m`} bold color={reset === 'here' ? GREEN : ORANGE} />
      </svg>
      <Say>{reset === 'here' ? 'The plan starts where the robot is, so the robot heads straight for the post.' : 'The plan starts meters away, in the wrong frame. The robot follows it out there, then all the way back.'}</Say>
    </Frame>
  );
}
