import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Wait = 'all' | 'fly';
const ease = (k: number) => k * k * (3 - 2 * k);
const RISE = 1; // s for the elevator
const SETTLE = 0.25; // the last bit of settling before "at goal", s
const TOL = 0.15; // fly-by tolerance, m (made up)

/** A pose that's only passed through can let the next move start when the elevator is merely close. */
export function PassThrough(): JSX.Element {
  const [wait, setWait] = useState<Wait>('all');
  const lift = (t: number) => ease(Math.min(1, t / RISE));
  // when the next edge (the arm swinging over) may start
  let go = RISE + SETTLE;
  if (wait === 'fly') for (let t = 0; t < RISE; t += 0.01) if (1 - lift(t) <= TOL) { go = t; break; }
  const arm = (t: number) => ease(Math.max(0, Math.min(1, (t - go) / 0.6)));
  const X = (t: number) => 34 + t * 140;
  const Y = (v: number) => 140 - v * 110;
  const curve = (f: (t: number) => number) => Array.from({ length: 101 }, (_, i) => `${i ? 'L' : 'M'}${X(i * 0.02).toFixed(1)} ${Y(f(i * 0.02)).toFixed(1)}`).join('');
  return (
    <Frame>
      <Choice<Wait> label="The middle pose waits for" options={[['all', 'Everything at its goal'], ['fly', 'Elevator within 15 cm']]} value={wait} set={setWait} />
      <svg viewBox="0 0 330 176" className={s.art} role="img" aria-label="Two curves over time: the elevator rising to a middle pose, and the arm swinging over in the next edge. The arm starts when the middle pose's wait ends.">
        <path d={`M${X(0)} ${Y(0)}H${X(2)}M${X(0)} ${Y(0)}V20`} stroke={DIM} />
        {wait === 'fly' && <rect x={X(0)} y={Y(1)} width={X(2) - X(0)} height={Y(1 - TOL) - Y(1)} fill={GREEN} opacity="0.2" />}
        <path d={curve(lift)} fill="none" stroke={BLUE} strokeWidth="2.5" />
        <path d={curve(arm)} fill="none" stroke={ORANGE} strokeWidth="2.5" />
        <path d={`M${X(go)} 20V${Y(0)}`} stroke={INK} strokeDasharray="3 3" />
        <Text x={X(go) + 4} y={Y(0) - 6} text="arm may go" color={INK} />
        <Text x={X(0) + 4} y={16} text="elevator" bold color={BLUE} />
        <Text x={X(0) + 76} y={16} text="arm" bold color={ORANGE} />
        <Text x={X(2)} y={170} text={`arm over: ${(go + 0.6).toFixed(2)} s`} end bold color={wait === 'fly' ? GREEN : '#fff'} />
      </svg>
      <Say>{wait === 'all' ? 'The arm waits for the elevator to finish settling, even though it only needed to be high enough.' : 'Close is enough: the arm starts swinging while the elevator finishes its last few centimeters.'}</Say>
    </Frame>
  );
}
