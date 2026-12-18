import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { FunnelTop } from './funnel';

const OPEN = 60;

/** A motor's encoder starts at 0 wherever the wall is. Copy in the CANcoder's angle once, and the two agree. */
export function StartsAtZero(): JSX.Element {
  const [start, setStart] = useState(40);
  const [seed, setSeed] = useState(false);
  const thinks = seed ? start : 0; // where the motor's encoder says it is at power-on
  const goes = start + (OPEN - thinks); // where the wall ends up when told "open"
  const past = goes > 100;
  return (
    <Frame>
      <svg viewBox="0 0 330 186" className={s.art} role="img" aria-label="The funnel from above. The robot is turned on with the clap daddy at some angle, then told to open. Without seeding, the motor thinks it started at 0 and swings the wall too far. With seeding, it goes to open.">
        <FunnelTop x={130} y={170} angle={Math.min(goes, 118)} ghost={start} color={past || goes !== OPEN ? ORANGE : GREEN} />
        <Text x={6} y={16} text={`at power-on: really ${start}°, motor says ${thinks}°`} bold color="#fff" />
        <Text x={6} y={34} text={`told “open” (${OPEN}°), it goes to ${goes}°`} bold color={goes === OPEN ? GREEN : ORANGE} />
        <Text x={324} y={180} text="dashed: where it was" end color={INK} />
      </svg>
      <Slide name="Where it was" min={0} max={93} value={start} set={setStart} says={`${start}°`} />
      <Check label="Copy the CANcoder in once" on={seed} set={setSeed} />
      <Say>{seed ? 'The motor’s encoder now starts from the real angle, and “open” is open.' : start === 0 ? 'Folded flat at power-on: here, 0 happens to be right. Try another angle.' : past ? 'The motor thinks it started at 0, so it adds the whole 60° on top. That’s into the frame.' : 'The motor thinks it started at 0, so it lands somewhere else.'}</Say>
    </Frame>
  );
}
