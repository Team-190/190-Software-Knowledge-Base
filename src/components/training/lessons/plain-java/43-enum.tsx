import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

type Mode = 'DEGREES' | 'RADIANS';
const MONO = 'var(--ifm-font-family-monospace)';

/** The same number is a different angle in each mode; toRadians turns it into what Math wants. */
export function AngleDial(): JSX.Element {
  const [mode, setMode] = useState<Mode>('DEGREES');
  const [angle, setAngle] = useState(30);
  const rad = mode === 'DEGREES' ? (angle * Math.PI) / 180 : angle;
  const [cx, cy, r] = [90, 90, 70];
  const px = cx + r * Math.cos(rad);
  const py = cy - r * Math.sin(rad);
  return (
    <Frame>
      <Choice<Mode> label="Mode" options={[['DEGREES', 'AngleMode.DEGREES'], ['RADIANS', 'AngleMode.RADIANS']]} value={mode} set={setMode} code />
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="A circle with a line from the center at the angle the number means in the chosen mode. In degrees, 30 is a small turn; in radians, 30 is almost five whole turns. Beside it, what toRadians gives back and the sine Math works out from it.">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={DIM} />
        <path d={`M${cx - r - 6} ${cy}H${cx + r + 6}M${cx} ${cy - r - 6}V${cy + r + 6}`} stroke={DIM} strokeWidth="0.75" />
        <path d={`M${cx} ${cy}L${px} ${py}`} stroke={BLUE} strokeWidth="3" strokeLinecap="round" />
        <path d={`M${px} ${py}V${cy}`} stroke={GREEN} strokeWidth="2" strokeDasharray="3 2" />
        <circle cx={px} cy={py} r={4} fill={BLUE} />
        <text x={180} y={40} fill={INK} fontSize="12" fontFamily={MONO}>
          {`angle = ${angle}`}
        </text>
        <text x={180} y={66} fill={INK} fontSize="12" fontFamily={MONO}>
          toRadians: <tspan fill={BLUE}>{rad.toFixed(3)}</tspan>
        </text>
        <text x={180} y={92} fill={INK} fontSize="12" fontFamily={MONO}>
          Math.sin: <tspan fill={GREEN}>{Math.sin(rad).toFixed(3)}</tspan>
        </text>
        {mode === 'RADIANS' && angle >= 7 && <Text x={180} y={124} text={`${(angle / (2 * Math.PI)).toFixed(1)} whole turns!`} color={ORANGE} bold />}
      </svg>
      <Slide name="angle" min={0} max={360} step={15} value={angle} set={setAngle} says={String(angle)} />
      <Say>{mode === 'DEGREES' ? 'In degrees, 360 is a full turn. toRadians changes it, because Math.sin only takes radians.' : 'In radians, a full turn is about 6.28, so radians stay as they are.'}</Say>
    </Frame>
  );
}
