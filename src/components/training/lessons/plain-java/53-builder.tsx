import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';

/** Name each setting, skip any you like: the rest keep their defaults. */
export function BuilderChain(): JSX.Element {
  const [places, setPlaces] = useState(true);
  const [mode, setMode] = useState(false);
  const calls = ['Calculator.builder()', ...(places ? ['.places(2)'] : []), ...(mode ? ['.angleMode(RADIANS)'] : []), '.build()'];
  const setting = (y: number, name: string, value: string, set: boolean) => (
    <text x={190} y={y} fill={set ? GREEN : DIM} fontSize="11.5" fontFamily={MONO}>
      {`${name}: ${value}`}
      {set ? '' : ' (default)'}
    </text>
  );
  return (
    <Frame>
      <div className={s.controls}>
        <label>
          <input type="checkbox" checked={places} onChange={(e) => setPlaces(e.target.checked)} /> <code>.places(2)</code>
        </label>
        <label>
          <input type="checkbox" checked={mode} onChange={(e) => setMode(e.target.checked)} /> <code>.angleMode(RADIANS)</code>
        </label>
      </div>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The chain of calls on the left, one per line, each giving back the same builder. On the right, the Calculator that build makes: each setting you called shows its value, and each you left out shows its default.">
        {calls.map((c, i) => (
          <g key={c}>
            <text x={10 + (i ? 14 : 0)} y={24 + i * 24} fill={i === calls.length - 1 ? GREEN : i ? BLUE : INK} fontSize="11.5" fontFamily={MONO}>
              {c}
            </text>
            {i > 0 && i < calls.length - 1 && (
              <text x={170} y={24 + i * 24} textAnchor="end" fill={DIM} fontSize="10" fontFamily={MONO}>
                ← this
              </text>
            )}
          </g>
        ))}
        <rect x={180} y={30} width={144} height={70} rx="8" fill="#26282c" stroke={GREEN} strokeWidth="2" />
        <text x={190} y={50} fill={INK} fontSize="11.5" fontWeight="700" fontFamily={MONO}>
          a Calculator
        </text>
        {setting(72, 'places', places ? '2' : '4', places)}
        {setting(90, 'angles', mode ? 'RADIANS' : 'DEGREES', mode)}
      </svg>
      <Say>Each setter gives back the builder itself (return this), so the next call goes straight on. build() makes the Calculator from whatever was set.</Say>
    </Frame>
  );
}
