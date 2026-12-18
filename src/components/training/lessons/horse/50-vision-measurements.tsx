import { useId, useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

/** A made-up tag: the black squares inside its border. */
const SQUARES = ['1100', '0110', '1001', '0101'].flatMap((row, y) => [...row].flatMap((c, x) => (c === '1' ? [[x, y]] : [])));

/** The same tag, photographed while the robot turns. Faster means blurrier, whichever way it turns. */
export function TooBlurry({ limit = 20 }: { /** The fastest turn that still counts, in degrees per second. */ limit?: number }): JSX.Element {
  const [speed, setSpeed] = useState(0); // degrees per second, positive to the left
  const id = useId().replace(/:/g, '');
  const smear = Math.abs(speed) / 12;
  const good = Math.abs(speed) <= limit;
  const off = good ? 0.02 + Math.abs(speed) * 0.001 : Math.abs(speed) * 0.0055;
  const u = 19;
  return (
    <Frame>
      <svg viewBox="0 0 330 214" className={s.art} role="img" aria-label="A camera's picture of a tag, next to where that picture says the robot is. Turning slowly, the tag is sharp and the answer is right. Turning fast either way, the tag smears and the answer is wrong.">
        <filter id={`${id}blur`} x="-60%" width="220%">
          <feGaussianBlur stdDeviation={`${smear.toFixed(1)} 0`} />
        </filter>
        <clipPath id={`${id}photo`}>
          <rect x="4" y="22" width="168" height="156" rx="4" />
        </clipPath>
        <Text x={4} y={14} text="The camera’s picture" />
        <rect x="4" y="22" width="168" height="156" rx="4" fill="#8d9097" />
        <g clipPath={`url(#${id}photo)`}>
          <g filter={`url(#${id}blur)`}>
            <rect x={88 - u * 4} y={100 - u * 4} width={u * 8} height={u * 8} fill="#fff" />
            <rect x={88 - u * 3} y={100 - u * 3} width={u * 6} height={u * 6} fill="#111" />
            {SQUARES.map(([x, y]) => (
              <rect key={`${x}${y}`} x={88 - u * 2 + x * u} y={100 - u * 2 + y * u} width={u + 0.5} height={u + 0.5} fill="#fff" />
            ))}
          </g>
        </g>
        <rect x="4" y="22" width="168" height="156" rx="4" fill="none" stroke={DIM} strokeWidth="2" />
        <Text x={184} y={14} text="What it works out" />
        <rect x="184" y="22" width="142" height="156" rx="4" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <RobotTop x={236} y={112} heading={90} size={18} />
        <RobotTop x={236 + off * 55} y={112 - off * 38} heading={90 + off * 18} size={18} ghost />
        <Text x={255} y={42} text="blue: really here" middle color="#86b6ef" />
        <Text x={255} y={168} text={`${off.toFixed(2)} m off`} middle bold color={good ? '#9be3c0' : ORANGE} />
        <rect x="4" y="186" width="322" height="26" rx="6" fill={good ? '#1f7a53' : '#6b3a26'} stroke={good ? GREEN : ORANGE} strokeWidth="1.5" />
        <Text x={165} y={203} text={good ? 'Use it' : 'Throw it away'} middle bold color="#fff" />
      </svg>
      <label className={s.slide}>
        <span>Turn left</span>
        <input type="range" min={-180} max={180} step={5} value={-speed} onChange={(e) => setSpeed(0 - Number(e.target.value))} aria-label="How fast the robot turns" aria-valuetext={`${speed} degrees per second`} />
        <span>right</span>
      </label>
      <p className={s.big} style={{ color: INK }}>
        {speed < 0 ? '−' : ''}
        {Math.abs(speed)}°/s <span>= {((speed * Math.PI) / 180).toFixed(2).replace('-', '−')} rad/s</span>
      </p>
      <p className={s.say} aria-live="polite">
        {good ? 'Sharp enough to find the tag’s corners, so the answer is close.' : speed < 0 ? 'Turning right is a negative speed, but the picture is just as blurry.' : 'The corners are smeared, so the answer is wrong. No picture is better than a bad one.'}
      </p>
    </Frame>
  );
}
