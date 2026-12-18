import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { useClock } from '../rebuilt_2026/trip';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const GOAL = 0.8;
// The carriage overshoots the goal, swings back below, and settles. Made up.
const height = (t: number) => GOAL * (1 - Math.exp(-t * 2.4) * Math.cos(t * 5.5));

/** "At goal" is close enough on either side. Without the absolute value, every height above the goal counts. */
export function EitherSide({ thing = 'carriage', below = false, unit = 'cm', per = 100 }: { thing?: string; /** Units for the drawing: the arm shows degrees. */ unit?: string; per?: number; /** The team's mistake subtracts the other way, so everything below the goal counts. */ below?: boolean }): JSX.Element {
  const [abs, setAbs] = useState(false);
  const [tol, setTol] = useState(3);
  const { t, bar, box } = useClock(3);
  const at = height(t);
  const err = GOAL - at; // meters
  const says = abs ? Math.abs(err) <= tol / 100 : (below ? -err : err) <= tol / 100;
  const really = Math.abs(err) <= tol / 100;
  const Y = (m: number) => 180 - m * 170;
  const X = (s: number) => 40 + s * 90;
  const path = Array.from({ length: 151 }, (_, i) => `${i ? 'L' : 'M'}${X((i / 150) * 3).toFixed(1)} ${Y(height((i / 150) * 3)).toFixed(1)}`).join('');
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label={`The ${thing}'s position over time: it rises past the goal, swings back below it and settles. A green band around the goal is close enough. A light says whether the code thinks it's at the goal.`}>
        <rect x={X(0)} y={Y(GOAL + tol / 100)} width={270} height={Y(GOAL - tol / 100) - Y(GOAL + tol / 100)} fill={GREEN} opacity="0.25" />
        <path d={`M${X(0)} ${Y(GOAL)}H${X(3)}`} stroke={INK} strokeDasharray="4 4" />
        <path d={path} fill="none" stroke="#3987e5" strokeWidth="2.5" />
        <circle cx={X(t)} cy={Y(at)} r="6" fill="#fff" />
        <Text x={X(0) - 4} y={Y(GOAL) + 4} text="goal" end />
        <circle cx="300" cy="18" r="10" fill={says ? (really ? GREEN : ORANGE) : '#34373d'} stroke="#fff" strokeWidth="2" />
        <Text x={284} y={22} text="at goal?" end bold color="#fff" />
        <Text x={X(0)} y={194} text={`${((at - GOAL) * per).toFixed(0)} ${unit} from the goal`} />
      </svg>
      {bar}
      <Slide name="Close enough" min={1} max={10} value={tol} set={setTol} says={`${tol} ${unit}`} />
      <Check label="Use the absolute value" on={abs} set={setAbs} />
      <Say>{says && !really ? below ? `It says “at goal” while the ${thing} is still below it. Below the goal, position − goal is negative, and every negative number is small enough.` : `It says “at goal” while the ${thing} is well above it. Above the goal, goal − position is negative, and every negative number is small enough.` : says ? 'Inside the band: close enough.' : 'Not there yet.'}</Say>
    </Frame>
  );
}
