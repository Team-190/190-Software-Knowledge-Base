import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { FunnelTop } from './funnel';

/** The CANcoder is geared, so it turns further than the clap daddy. Its reading has to be divided back down. */
export function GearedSensor({ ratio }: { /** CANcoder turns per clap-daddy turn. */ ratio: number }): JSX.Element {
  const [angle, setAngle] = useState(60);
  const [divide, setDivide] = useState(false);
  const sensor = angle * ratio;
  const read = divide ? sensor / ratio : sensor;
  return (
    <Frame>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label={`The funnel from above, with the clap daddy at its real angle and a dashed one at the angle the code reads. The CANcoder beside it turns ${ratio} times as far as the clap daddy.`}>
        <FunnelTop x={110} y={160} angle={angle} ghost={read % 360} color={divide ? GREEN : BLUE} />
        <circle cx="270" cy="80" r="34" fill="#34373d" stroke={INK} strokeWidth="2" />
        <path d="M270 80V48" stroke={ORANGE} strokeWidth="4" strokeLinecap="round" transform={`rotate(${sensor} 270 80)`} />
        <Text x={270} y={134} text="CANcoder" middle />
        <Text x={270} y={152} text={`${sensor.toFixed(0)}°`} middle bold color="#fff" />
        <Text x={6} y={16} text={`clap daddy really ${angle}°`} bold color="#fff" />
        <Text x={6} y={34} text={`code reads ${read.toFixed(0)}°`} bold color={divide ? GREEN : ORANGE} />
      </svg>
      <Slide name="Clap daddy" min={0} max={93} value={angle} set={setAngle} says={`${angle}°`} />
      <Check label={`Divide by ${ratio}`} on={divide} set={setDivide} />
      <Say>{divide ? 'Divided by the gearing, the reading matches the wall.' : angle === 0 ? 'At 0° both agree. Move the clap daddy.' : `The CANcoder turns ${ratio} times as far as the wall, so its number is ${ratio} times too big.`}</Say>
    </Frame>
  );
}
