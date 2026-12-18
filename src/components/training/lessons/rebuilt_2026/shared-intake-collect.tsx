import { useState, type JSX } from 'react';
import { BLUE, DIM, ORANGE, Text } from '../../figure/art';
import { Frame, Say, useCalm, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from './fourbar';

/** An override beats the state until someone clears it. Deploying alone doesn't. */
export function StillOverridden(): JSX.Element {
  const [now, setNow] = useState({ out: false, override: false, by: '' });
  const [is, setIs] = useState(IN);
  const [spin, setSpin] = useState(0);
  const end = now.out ? DOWN : IN;
  const volts = now.override ? -6 : now.out ? 5 : 0;
  const box = useFrames((dt) => {
    if (is !== end) setIs(toward(is, end, dt * 130));
    if (volts) setSpin((a) => (a + volts * 45 * dt) % 360);
  });
  const position = useCalm() ? end : is;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 232" className={s.art} role="img" aria-label="The intake, with a switch that decides what the rollers listen to: the state, or the operator's override. Deploying moves the intake but leaves the switch alone. Collecting also flips the switch back to the state.">
        <rect x="8" y="6" width="130" height="28" rx="7" fill="#26282c" stroke={now.override ? DIM : BLUE} strokeWidth={now.override ? 1.5 : 3} opacity={now.override ? 0.5 : 1} />
        <Text x={73} y={25} text={`state: ${now.out ? 'INTAKE' : 'STOW'}`} middle bold={!now.override} />
        <rect x="192" y="6" width="130" height="28" rx="7" fill="#26282c" stroke={now.override ? ORANGE : DIM} strokeWidth={now.override ? 3 : 1.5} opacity={now.override ? 1 : 0.5} />
        <Text x={257} y={25} text="override: spit" middle bold={now.override} />
        <path d={`M${now.override ? 257 : 73} 36L165 58`} stroke={now.override ? ORANGE : BLUE} strokeWidth="4" strokeLinecap="round" />
        <circle cx="165" cy="58" r="5" fill="#fff" />
        <Text x={176} y={64} text="the rollers listen to" />
        <g transform="translate(0 44)">
          <Linkage position={position} rollers={volts > 0 ? 'in' : volts < 0 ? 'out' : 'off'} spin={spin} />
        </g>
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setNow({ ...now, override: true, by: 'spit' })}>
          Operator: spit
        </button>
        <button type="button" onClick={() => setNow({ ...now, out: true, by: 'deploy' })}>
          deploy()
        </button>
        <button type="button" onClick={() => setNow({ out: true, override: false, by: 'collect' })}>
          collect()
        </button>
        <button type="button" onClick={() => setNow({ ...now, out: false, by: 'stow' })}>
          stow()
        </button>
      </div>
      <Say>
        {now.override
          ? now.out
            ? 'The intake is out, but it’s spitting: the override is still on. Nobody cleared it.'
            : 'The operator cleared a jam, and the override stays on until something turns it off. Now deploy.'
          : now.by === 'collect'
            ? 'Out, and listening to the state again. This works whatever happened before.'
            : 'Let the operator spit first. Then compare deploy() and collect().'}
      </Say>
    </Frame>
  );
}
