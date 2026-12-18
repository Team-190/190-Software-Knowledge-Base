import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const PER = 210;
const DELAY = 0.2; // drawn longer than the real one, so it can be seen
/** Where the robot will be in a moment. If it's spinning while it drives, that's a curve, not a line. */
export function AMomentLater(): JSX.Element {
  const [speed, setSpeed] = useState(3);
  const [spin, setSpin] = useState(0);
  const [curve, setCurve] = useState(false);
  const at = (t: number): [number, number] => {
    const w = (spin * Math.PI) / 180;
    if (Math.abs(w) < 0.01) return [speed * t, 0];
    return [(speed / w) * Math.sin(w * t), (speed / w) * (1 - Math.cos(w * t))];
  };
  const draw = ([x, y]: [number, number]): [number, number] => [60 + x * PER, 110 - y * PER];
  const real = draw(at(DELAY));
  const guess = curve ? real : draw([speed * DELAY, 0]);
  const off = Math.hypot(real[0] - guess[0], real[1] - guess[1]) / PER;
  const moving = speed > 0 || spin !== 0;
  return (
    <Frame caption="The delay is drawn as 0.2 s here. Turnover’s is much shorter.">
      <svg viewBox="0 0 330 220" className={s.art} role="img" aria-label="The robot now, and where it really is when the shot leaves. A dashed outline shows the guess. Going straight, the guess is right. When the robot spins too, its path is a curve, and only a guess that follows the curve is right.">
        <path d={Array.from({ length: 21 }, (_, i) => `${i ? 'L' : 'M'}${draw(at((DELAY * i) / 20)).join(' ')}`).join('')} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 5" />
        <g opacity="0.45">
          <RobotTop x={60} y={110} heading={0} size={26} />
        </g>
        <RobotTop x={real[0]} y={real[1]} heading={spin * DELAY} size={26} />
        <g transform={`rotate(${curve ? -spin * DELAY : 0} ${guess.join(' ')})`}>
          <rect x={guess[0] - 32} y={guess[1] - 32} width="64" height="64" rx="5" fill="none" stroke={off < 0.02 && (curve || !spin) ? GREEN : ORANGE} strokeWidth="3" strokeDasharray="6 4" />
        </g>
        <Text x={60} y={158} text="now" middle color={DIM} />
        <Text x={324} y={18} text="dashed: the guess" end />
      </svg>
      <Slide name="Speed" min={0} max={4} step={0.5} value={speed} set={setSpeed} says={`${speed.toFixed(1)} m/s`} />
      <Slide name="Spin" min={-300} max={300} step={20} value={spin} set={setSpin} says={`${spin}°/s`.replace('-', '−')} />
      <div className={s.controls}>
        <Check label="Count the spin too" on={curve} set={setCurve} />
      </div>
      <Say>{!moving ? 'Standing still, the shot leaves from right here. Nothing to work out.' : curve || !spin ? 'The shot leaves from where the robot will be, not where it is now.' : `It drives while it spins, so it follows a curve. The straight guess is ${Math.max(1, Math.round(off * 100))} cm off, and facing the wrong way.`}</Say>
    </Frame>
  );
}
