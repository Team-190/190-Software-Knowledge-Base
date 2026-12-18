import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const AIM = -179;
const CLOSE = 2;
const [CX, CY, R] = [96, 100, 78];
const on = (d: number, r: number): [number, number] => [CX + r * Math.cos(rad(d)), CY - r * Math.sin(rad(d))];
const show = (d: number) => `${d < 0 ? '−' : ''}${Math.abs(d)}°`;

/** Headings jump from 180 to −180 right where the robot often aims. Plain subtraction gets that wrong. */
export function AroundTheBack(): JSX.Element {
  const [turn, setTurn] = useState(179); // keeps counting past 180, so the slider doesn't jump
  const heading = wrap(turn);
  const plain = Math.abs(heading - AIM);
  const real = Math.abs(wrap(heading - AIM));
  const aimed = real <= CLOSE;
  const row = (y: number, title: string, v: number) => {
    const yes = v <= CLOSE;
    return (
      <g>
        <rect x="196" y={y} width="130" height="46" rx="7" fill="#26282c" stroke={yes ? GREEN : DIM} strokeWidth="2" />
        <Text x={206} y={y + 18} text={title} />
        <Text x={206} y={y + 36} text={`${v}° apart`} bold color="#fff" />
        <Text x={318} y={y + 36} text={yes ? '✓' : '✗'} end bold color={yes ? '#9be3c0' : ORANGE} />
      </g>
    );
  };
  return (
    <Frame>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A robot from above, facing nearly backward, next to the angle it should aim at. Subtracting the two headings says they are far apart when one is 179 and the other is minus 179. Measuring the shorter way around says they are 2 degrees apart.">
        <circle cx={CX} cy={CY} r={R} fill="#26282c" stroke={DIM} strokeWidth="2" />
        <Text x={CX + R - 6} y={CY + 4} text="0°" end />
        <Text x={CX - R + 8} y={CY - 24} text="180°" />
        <Text x={CX - R + 8} y={CY + 34} text="−180°" />
        <path d={`M${CX} ${CY}L${on(AIM, R + 12).join(' ')}`} stroke={ORANGE} strokeWidth="2.5" strokeDasharray="5 5" />
        <path d={`M${on(turn, 30).join(' ')}L${on(turn, R).join(' ')}`} stroke={BLUE} strokeWidth="3" />
        <RobotTop x={CX} y={CY} heading={turn} size={19} />
        <Text x={196} y={20} text={`Robot: ${show(heading)}`} bold color="#86b6ef" />
        <Text x={196} y={38} text={`Aim: ${show(AIM)}`} bold color={ORANGE} />
        {row(52, 'Subtracting', plain)}
        {row(108, 'The shorter way', real)}
        <Text x={196} y={178} text="Aimed: within 2°" />
      </svg>
      <label className={s.slide}>
        <span>Turn the robot</span>
        <input type="range" min={150} max={210} step={1} value={turn} onChange={(e) => setTurn(Number(e.target.value))} aria-valuetext={`${heading} degrees`} />
        <span className={s.reading}>{show(heading)}</span>
      </label>
      <p className={s.say} aria-live="polite">
        {plain !== real ? `${aimed ? 'It’s aimed, but subtracting' : 'Subtracting'} says ${plain}°. Headings jump from 180 to −180 right here.` : aimed ? 'Aimed. On this side of 180°, both ways agree.' : 'Not aimed yet. On this side of 180°, both ways agree.'}
      </p>
    </Frame>
  );
}
