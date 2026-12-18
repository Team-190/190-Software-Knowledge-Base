import { useState, type JSX } from 'react';
import { BLUE, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Hopper, STOPPED, turn } from './clopper';

const JOBS = ['Stop the tunnel', 'Stop the floor', 'Let go of the side rollers', 'Stow the shooter'] as const;
const FORGOT = ['The tunnel still pushes fuel into a wheel that’s slowing down. It’ll jam, or dribble out.', 'The floor keeps packing fuel against a stopped tunnel.', 'The side rollers are still overridden, so they won’t help the next time you feed.', 'The flywheel keeps spinning. It’s loud, and it drains the battery.'];
/** Each job on its own leaves something running. */
export function ForgetOne(): JSX.Element {
  const [done, setDone] = useState([false, false, false, false]);
  const [turned, setTurned] = useState(STOPPED);
  const volts = { floor: done[1] ? 0 : 9, top: done[0] ? 0 : 11, bottom: done[0] ? 0 : 11, side: done[2] ? 0 : 6 };
  const box = useFrames((dt) => done.some((d) => !d) && setTurned(turn(turned, volts, dt)));
  const left = done.indexOf(false);
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="Turnover's hopper from above, with every roller turning until you stop it, and the flywheel past the tunnel.">
        <Hopper id="hold" volts={volts} turned={turned} names={false} fuel={[[122, 124], [154, 114], [188, 126], [138, 156], [174, 154]]} />
        <circle cx="54" cy="32" r="20" fill="#34373d" stroke={done[3] ? BLUE : ORANGE} strokeWidth="3" />
        <g transform={`rotate(${done[3] ? 0 : turned.top * -4} 54 32)`}>
          <path d="M54 16V48M38 32H70" stroke={done[3] ? BLUE : ORANGE} strokeWidth="3" />
        </g>
      </svg>
      <div className={s.controls}>
        {JOBS.map((name, i) => (
          <Check key={name} label={name} on={done[i]} set={(v) => setDone(done.map((d, j) => (i === j ? v : d)))} />
        ))}
      </div>
      <Say>{left < 0 ? 'Quiet. The fuel stays where it is.' : done.some(Boolean) ? FORGOT[left] : 'The driver let go, and everything is still running. Stop it.'}</Say>
    </Frame>
  );
}
