import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

/** Full power until climbed, then stop. The robot stays up because the winch holds, not because the motor keeps pulling. */
export function PullUntilUp(): JSX.Element {
  const [on, setOn] = useState(false);
  const [up, setUp] = useState(0);
  const climbed = up >= 1;
  const box = useFrames((dt) => on && !climbed && setUp((u) => Math.min(1, u + dt * 0.5)));
  const y = 150 - up * 70;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The robot hanging from the cage by its winch rope. Winching pulls it up until it's climbed, then the motor stops.">
        <path d="M150 10V40M210 10V40M140 40H220" stroke={DIM} strokeWidth="5" strokeLinecap="round" />
        <path d={`M180 40V${y - 22}`} stroke={INK} strokeWidth="2" />
        <rect x="140" y={y - 22} width="80" height="40" rx="5" fill="#1d3552" stroke={climbed ? GREEN : BLUE} strokeWidth="2.5" />
        <path d="M20 160H310" stroke="#6d7178" strokeWidth="3" />
        <Text x={14} y={30} text="cage" color={INK} />
        <Text x={324} y={30} text={climbed ? 'climbed: 0 V' : on ? '12 V' : '0 V'} end bold color={climbed ? GREEN : '#fff'} />
      </svg>
      <div className={s.controls}>
        <button
          type="button"
          onClick={() => {
            setUp(0);
            setOn(true);
          }}
        >
          Winch
        </button>
      </div>
      <Say>{!on ? 'Hooked on the cage. Press winch.' : climbed ? 'Climbed, so the command ended and the motor stopped. The winch holds it up.' : 'Full power, all the way up.'}</Say>
    </Frame>
  );
}
