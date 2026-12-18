import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

export { AlignTuner } from './align-tuner';

type Who = 'robot' | 'post';
const START = 1.2; // m from the post, along one axis

/** calculate(measurement, goal) pushes from the measurement toward the goal. Swap them, and it pushes the other way. */
export function WhoIsAtZero(): JSX.Element {
  const [who, setWho] = useState<Who>('robot');
  const [t, setT] = useState(0);
  const box = useFrames((dt) => setT((x) => (x > 3 ? 0 : x + dt)));
  // The error shrinks when the push is toward the post, and grows when it's away.
  const k = 1.6;
  const left = who === 'robot' ? START * Math.exp(-k * t) : Math.min(START * Math.exp(k * t), 4);
  const X = (d: number) => 290 - d * 60;
  return (
    <Frame box={box}>
      <Choice<Who> label="Standing at 0" options={[['robot', 'The robot'], ['post', 'The post']]} value={who} set={(v) => { setWho(v); setT(0); }} />
      <svg viewBox="0 0 330 120" className={s.art} role="img" aria-label="The robot and a reef post on one line, with the distance between them. The controller pushes the robot toward the post or away from it, depending on which one it's told stands at 0.">
        <rect x="300" y="20" width="12" height="80" rx="3" fill="#5a5d63" />
        <circle cx={X(0)} cy={60} r="6" fill={GREEN} />
        <RobotTop x={Math.max(-20, X(left)) - 16} y={60} heading={0} size={14} />
        <Text x={X(0)} y={92} text="post" middle color={INK} />
        <Text x={6} y={16} text={who === 'robot' ? 'robot at 0, post at +1.2' : 'post at 0, robot at +1.2'} bold color={who === 'robot' ? BLUE : ORANGE} />
        <Text x={6} y={112} text={`${left.toFixed(2)} m from the post`} bold color={who === 'robot' ? GREEN : ORANGE} />
      </svg>
      <Say>{who === 'robot' ? 'The controller pushes from 0 toward 1.2: toward the post. As the error shrinks, so does the speed.' : 'The controller thinks the robot is at 1.2 and wants it at 0, so it drives the other way, faster and faster.'}</Say>
    </Frame>
  );
}
