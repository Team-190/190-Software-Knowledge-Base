import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Side } from './climber';

/** The robot tilts while it climbs. Ask the gyro once, and the climber only knows how it sat at the start. */
export function StillLevel(): JSX.Element {
  const [tilt, setTilt] = useState(0);
  const [give, setGive] = useState<'once' | 'ask'>('once');
  const knows = give === 'ask' ? tilt : 0;
  const ok = knows === tilt;
  return (
    <Frame>
      <Choice<'once' | 'ask'> label="What the climber gets" options={[['once', 'The roll at the start'], ['ask', 'A way to ask for it']]} value={give} set={setGive} />
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The robot hanging from the tower, tilted, next to the tilt the climber knows about">
        <path d="M60 12V146" stroke={DIM} strokeWidth="8" />
        <path d="M60 22H124" stroke={DIM} strokeWidth="6" />
        <g transform={`rotate(${-tilt} 112 22)`}>
          <path d="M112 22V66" stroke={BLUE} strokeWidth="7" strokeLinecap="round" />
          <Side x={84} y={114} />
        </g>
        <Text x={324} y={128} text={`gyro: ${tilt}°`} end bold color="#fff" />
        <Text x={324} y={146} text={`climber knows: ${knows}°`} end bold color={ok ? GREEN : ORANGE} />
      </svg>
      <Slide name="Tilt" min={0} max={25} value={tilt} set={setTilt} says={`${tilt}°`} />
      <Say>{ok ? (tilt ? 'The climber asks the gyro every time, so it always knows.' : 'The robot is level. Now tilt it.') : 'The constructor ran once, when the robot turned on. That number never changes again.'}</Say>
    </Frame>
  );
}
