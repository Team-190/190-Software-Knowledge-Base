import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const DRIFT = 35;
const [CX, CY] = [165, 104];

/** The robot's idea of "away from the driver" has drifted. The button makes it "the way I'm facing now", so facing matters. */
export function ThisWayIsForward(): JSX.Element {
  const [facing, setFacing] = useState(-20); // really, from the driver's view: 0 is straight away
  const [off, setOff] = useState(DRIFT); // how far the code's heading is from the real one
  const [pressed, setPressed] = useState(false);
  const thinks = facing + off;
  const way = -off; // the robot turns "away" by its own idea of where that is
  const at = (d: number, r: number): [number, number] => [CX - r * Math.sin(rad(d)), CY - r * Math.cos(rad(d))];
  const fixed = Math.abs(off) <= 2;
  const round = (d: number) => `${d < 0 ? '−' : ''}${Math.abs(d)}°`;
  const say = !pressed
    ? 'The gyro has drifted. The driver pushes straight away from them, and the robot goes off to the side.'
    : fixed
      ? 'The robot was facing straight away, so now its idea of “away” is right. Forward means forward again.'
      : `You pressed it while the robot was ${Math.abs(off)}° crooked, so now every push is ${Math.abs(off)}° off. Turn it to face away first.`;
  return (
    <Frame>
      <svg viewBox="0 0 330 226" className={s.art} role="img" aria-label="A robot on the field with the driver at the bottom, pushing the stick straight away. Because the robot's heading is wrong, it drives off at an angle. Pressing the button when the robot faces straight away fixes it.">
        <rect x="2" y="2" width="326" height="180" rx="4" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <path d={`M${CX} ${CY}V10`} stroke={DIM} strokeWidth="2" strokeDasharray="4 5" />
        <Text x={CX + 8} y={18} text="straight away" />
        <Arrow from={at(way, 34)} to={at(way, 88)} color={fixed ? GREEN : ORANGE} width={4} />
        <RobotTop x={CX} y={CY} heading={facing + 90} size={20} />
        <Text x={10} y={150} text={`Really facing: ${round(facing)}`} bold color="#86b6ef" />
        <Text x={10} y={168} text={`Thinks: ${round(thinks)}`} bold color={fixed ? '#9be3c0' : ORANGE} />
        <Text x={320} y={168} text="arrow: where a push sends it" end />
        <circle cx={CX} cy="204" r="18" fill="#1a1a1a" stroke={DIM} strokeWidth="2" />
        <path d={`M${CX} 204V192`} stroke={BLUE} strokeWidth="3" />
        <circle cx={CX} cy="192" r="8" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
        <Text x={CX + 28} y={208} text="driver, pushing away" />
      </svg>
      <label className={s.slide}>
        <span>Turn the robot</span>
        <input type="range" min={-60} max={60} step={2} value={-facing} onChange={(e) => setFacing(0 - Number(e.target.value))} aria-valuetext={`facing ${facing} degrees`} />
        <span className={s.reading}>{round(facing)}</span>
      </label>
      <div className={s.controls}>
        <button
          type="button"
          onClick={() => {
            setOff(0 - facing);
            setPressed(true);
          }}
        >
          Press D-pad down
        </button>
        <button
          type="button"
          onClick={() => {
            setOff(DRIFT);
            setFacing(-20);
            setPressed(false);
          }}
        >
          Start over
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
