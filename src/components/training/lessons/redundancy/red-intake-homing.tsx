import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Slide } from './slide';

const START = 0.12; // where the slide really is at power-on; its encoder says 0

/** Drive in until it stalls against the stop. That spot is zero. */
export function FindZero(): JSX.Element {
  const [phase, setPhase] = useState<'off' | 'in' | 'done'>('off');
  const [at, setAt] = useState(START);
  const [reads, setReads] = useState(0);
  const [amps, setAmps] = useState(0);
  const box = useFrames((dt) => {
    if (phase !== 'in') return;
    if (at > 0) {
      const step = Math.min(at, dt * 0.12);
      setAt(at - step);
      setReads(reads - step);
      setAmps(12);
    } else if (amps < 46) setAmps(Math.min(60, amps + dt * 120));
    else {
      setPhase('done');
      setReads(0);
      setAmps(0);
    }
  });
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The intake slide, out a little at power-on while its encoder says 0. Homing drives it in at minus 6 volts until it hits the stop and the current passes 45 amps, then calls that zero.">
        <Slide x={150} y={100} out={at} color={phase === 'done' ? GREEN : '#3987e5'} />
        <path d="M110 70V130" stroke={ORANGE} strokeWidth="4" />
        <Text x={110} y={62} text="stop" middle color={INK} />
        <Text x={6} y={16} text={`really ${(at * 100).toFixed(0)} cm out`} bold color="#fff" />
        <Text x={6} y={34} text={`encoder says ${(reads * 100).toFixed(0)} cm`} bold color={Math.abs(reads - at) < 0.005 ? GREEN : ORANGE} />
        <Text x={324} y={16} text={phase === 'in' ? `−6 V, ${amps.toFixed(0)} A` : '0 V'} end bold color={amps > 45 ? ORANGE : '#fff'} />
      </svg>
      <div className={s.controls}>
        <button
          type="button"
          onClick={() => {
            setAt(START);
            setReads(0);
            setAmps(0);
            setPhase('in');
          }}
        >
          Home
        </button>
      </div>
      <Say>{phase === 'off' ? 'Turned on with the slide part way out. Its encoder starts at 0 anyway, so it’s wrong by 12 cm.' : phase === 'in' ? (at > 0 ? 'Driving in slowly.' : 'Against the stop: it can’t move, so the current climbs.') : 'Over 45 A: stopped, and this is zero now. The encoder agrees with the slide.'}</Say>
    </Frame>
  );
}
