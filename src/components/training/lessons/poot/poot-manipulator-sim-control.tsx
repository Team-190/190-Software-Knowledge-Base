import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

export { ArmTuner } from './arm-tuner';

/** The motor's voltage is two answers added: feedback for how far off it is, feedforward for what the plan already needs. */
export function TwoAnswersAdded(): JSX.Element {
  const [off, setOff] = useState(10);
  const [ff, setFf] = useState(true);
  const [fb, setFb] = useState(true);
  const angle = 30; // degrees up from level, moving up at the plan's speed
  const feedback = fb ? 0.08 * off : 0;
  const feedforward = ff ? 0.5 * Math.cos((angle * Math.PI) / 180) + 0.03 * 60 : 0;
  const X = (v: number) => 20 + v * 56;
  const bar = (y: number, from: number, v: number, color: string, name: string) => (
    <g>
      <rect x={X(from)} y={y} width={Math.max(0, X(v) - X(0))} height="22" rx="3" fill={color} />
      <Text x={Math.min(X(from), 200) + 2} y={y - 6} text={name} color={INK} />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 130" className={s.art} role="img" aria-label="Two bars laid end to end make the motor's voltage: feedforward, for gravity and the plan's speed, then feedback, for how far the arm is behind the plan.">
        {bar(30, 0, feedforward, BLUE, `feedforward ${feedforward.toFixed(2)} V`)}
        {bar(78, feedforward, feedback, ORANGE, `feedback ${feedback.toFixed(2)} V`)}
        <path d={`M${X(feedforward + feedback)} 20V110`} stroke="#fff" strokeWidth="2" />
        <Text x={X(feedforward + feedback) - 6} y={124} text={`motor: ${(feedforward + feedback).toFixed(2)} V`} end bold color={GREEN} />
      </svg>
      <Slide name="Behind the plan" min={0} max={30} value={off} set={setOff} says={`${off}°`} />
      <div className={s.controls}>
        <Check label="Feedforward" on={ff} set={setFf} />
        <Check label="Feedback" on={fb} set={setFb} />
      </div>
      <Say>{!ff ? 'Feedback alone only pushes once the arm is already behind. It’s always a little behind.' : !fb ? 'Feedforward alone follows the plan, but nothing pulls the arm back if it gets off.' : off === 0 ? 'Right on the plan: feedback has nothing to add.' : 'The plan’s needs, plus a push back toward it.'}</Say>
    </Frame>
  );
}
