import { useState, type JSX } from 'react';
import { Arrow, BLUE, GREEN, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { deg, rad, Turret, wrap } from './turret';

const PER = 46; // drawing units in a meter
const HUB = [165, 30];
const WIDE = 3; // meters each way

/** Drive past the hub. The turret has to keep turning, fastest when the hub is closest, so it helps to know how fast. */
export function PassingBy(): JSX.Element {
  const [speed, setSpeed] = useState(2);
  const [far, setFar] = useState(1.6);
  const [help, setHelp] = useState(false);
  const [run, setRun] = useState({ x: -1, way: 1, angle: 70 });
  const aim = (x: number) => deg(Math.atan2(far, -x));
  const v = speed * run.way;
  const rate = deg((far * v) / (run.x * run.x + far * far)); // how fast the direction to the hub changes
  const box = useFrames((dt) => {
    let { x, way, angle } = run;
    x += speed * way * dt;
    if (Math.abs(x) > WIDE) {
      way = -way;
      x = Math.sign(x) * WIDE;
    }
    const goal = aim(x);
    const known = help ? deg((far * speed * way) / (x * x + far * far)) : 0;
    angle += (known + 7 * wrap(goal - angle)) * dt;
    setRun({ x, way, angle });
  });
  const off = wrap(run.angle - aim(run.x));
  const x = HUB[0] + run.x * PER;
  const y = HUB[1] + far * PER;
  const good = Math.abs(off) < 2;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="The robot drives sideways past the hub, back and forth. A dashed line shows where the turret points. Without help, it lags behind the hub, most when the robot is closest. With feedforward, it stays on.">
        <rect x={HUB[0] - 14} y={HUB[1] - 14} width="28" height="28" rx="4" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <path d={`M${x} ${y}L${x + 300 * Math.cos(rad(run.angle))} ${y - 300 * Math.sin(rad(run.angle))}`} stroke={good ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="4 6" />
        <Turret x={x} y={y} heading={0} angle={run.angle} good={good} size={18} />
        {speed > 0 && <Arrow from={[x, y + 30]} to={[x + v * 18, y + 30]} color={BLUE} width={3} />}
        <Text x={6} y={16} text={`off by ${Math.abs(off).toFixed(0)}°`} bold color={good ? '#9be3c0' : ORANGE} />
      </svg>
      <p className={s.big}>
        {Math.abs(Math.round(rate))}°/s <span>is how fast the turret has to turn right now</span>
      </p>
      <Slide name="Speed" min={0} max={3.5} step={0.25} value={speed} set={setSpeed} says={`${speed.toFixed(1)} m/s`} />
      <Slide name="Distance" min={1} max={2.7} step={0.1} value={far} set={setFar} says={`${far.toFixed(1)} m`} />
      <div className={s.controls}>
        <Check label="Tell it how fast to turn" on={help} set={setHelp} />
      </div>
      <Say>{help ? 'It turns before there’s any error, so it stays on the hub.' : 'It only turns once it’s already off, so it’s always behind. Get closer, or drive faster.'}</Say>
    </Frame>
  );
}
