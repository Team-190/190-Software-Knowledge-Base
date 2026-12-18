import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Where = 'STOW_DOWN' | 'L2' | 'L3' | 'GROUND_INTAKE';
const H: Record<string, number> = { STOW_DOWN: 0.1, GROUND_INTAKE: 0.05, L2: 0.32, L3: 0.72, L4: 1.27 };

/** At a reef level, a new height moves the robot right away. Anywhere else, this command does nothing. */
export function MoveNowOrLater(): JSX.Element {
  const [where, setWhere] = useState<Where>('L3');
  const [pressed, setPressed] = useState(false);
  const at = ['L2', 'L3'].includes(where);
  const height = pressed && at ? H.L4 : H[where];
  const Y = (h: number) => 150 - h * 100;
  return (
    <Frame>
      <Choice<Where> label="Superstructure is at" options={[['STOW_DOWN', 'STOW_DOWN'], ['L2', 'L2'], ['L3', 'L3'], ['GROUND_INTAKE', 'GROUND_INTAKE']]} value={where} set={(v) => { setWhere(v); setPressed(false); }} />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="Poot's elevator beside the reef's levels. Pressing the L4 button moves the carriage up to L4 only if it was already at a reef level.">
        {['L2', 'L3', 'L4'].map((l) => (
          <g key={l}>
            <path d={`M200 ${Y(H[l])}H300`} stroke="#5a5d63" strokeWidth="5" />
            <Text x={306} y={Y(H[l]) + 4} text={l} color={INK} />
          </g>
        ))}
        <path d="M90 20V160M130 20V160" stroke="#5a5d63" strokeWidth="4" />
        <rect x="86" y={Y(height) - 8} width="48" height="16" rx="3" fill={pressed && at ? GREEN : '#3987e5'} />
        <Text x={6} y={16} text={!pressed ? 'Press L4' : at ? 'moved to L4 now' : 'this command: nothing'} bold color={!pressed ? '#fff' : at ? GREEN : ORANGE} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setPressed(true)}>L4 button</button>
      </div>
      <Say>{!pressed ? 'Pick where the robot is, then press the button.' : at ? 'Already at a reef level: remember L4 and go there now.' : 'Not at a reef level, so this command does nothing. When stowed, another binding on the same button remembers the height for the next score.'}</Say>
    </Frame>
  );
}
