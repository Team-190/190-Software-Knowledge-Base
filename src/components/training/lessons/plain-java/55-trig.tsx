import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

/** sin is how high the point on the circle is, cos how far across. */
export function UnitCircle(): JSX.Element {
  const [deg, setDeg] = useState(30);
  const rad = (deg * Math.PI) / 180;
  const [cx, cy, r] = [110, 100, 80];
  const x = cx + r * Math.cos(rad);
  const y = cy - r * Math.sin(rad);
  const tan = Math.abs(Math.cos(rad)) < 1e-9 ? 'undefined' : Math.tan(rad).toFixed(3);
  return (
    <Frame>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A circle of radius 1 with a point on it at the chosen angle. A green line from the point down to the axis is the sine, and an orange line along the axis is the cosine. The values of sin, cos and tan are written beside it.">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={DIM} />
        <path d={`M${cx - r - 8} ${cy}H${cx + r + 8}M${cx} ${cy - r - 8}V${cy + r + 8}`} stroke={DIM} strokeWidth="0.75" />
        <path d={`M${cx} ${cy}L${x} ${y}`} stroke={BLUE} strokeWidth="2.5" />
        <path d={`M${x} ${y}V${cy}`} stroke={GREEN} strokeWidth="3" />
        <path d={`M${cx} ${cy}H${x}`} stroke={ORANGE} strokeWidth="3" />
        <circle cx={x} cy={y} r={4} fill={BLUE} />
        <Text x={220} y={50} text={`sin(${deg}) = ${Math.sin(rad).toFixed(3)}`} color={GREEN} bold />
        <Text x={220} y={74} text={`cos(${deg}) = ${Math.cos(rad).toFixed(3)}`} color={ORANGE} bold />
        <Text x={220} y={98} text={`tan(${deg}) = ${tan}`} color={BLUE} bold />
        <Text x={220} y={130} text="(in degrees mode)" color={DIM} />
      </svg>
      <Slide name="angle" min={0} max={360} step={5} value={deg} set={setDeg} says={`${deg}°`} />
      <Say>{deg % 90 === 0 && deg % 180 !== 0 ? 'Straight up or down: cos is 0, so tan (sin ÷ cos) has no answer. Java gives a huge number instead, from rounding.' : 'The calculator turns the angle into radians first (lesson 43), then asks Math.'}</Say>
    </Frame>
  );
}
