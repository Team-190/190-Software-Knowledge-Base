import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type X = 'real' | 'nan';
const MONO = 'var(--ifm-font-family-monospace)';
const FRAMES = ['run()', 'handle(line)', 'respond(line)', 'calc.evaluate("1 / 0")', 'Checks.requireFinite(x)'];

/** A throw stops the method, and every caller above it, until something catches it. */
export function ThrowFlow(): JSX.Element {
  const [x, setX] = useState<X>('nan');
  const thrown = x === 'nan';
  return (
    <Frame>
      <Choice<X> label="x is" options={[['real', 'a real answer'], ['nan', 'Infinity']]} value={x} set={setX} />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="The methods that are running, as a stack: run called handle, which called respond, and so on down to requireFinite. With a real answer, the value goes back up the stack. When requireFinite throws, every method above it stops where it is, and the exception carries its message up.">
        {FRAMES.map((f, i) => {
          const y = 8 + i * 34;
          const top = i === FRAMES.length - 1;
          return (
            <g key={f}>
              <rect x={20 + i * 10} y={y} width={220} height={28} rx="5" fill="#26282c" stroke={top && thrown ? ORANGE : BLUE} strokeWidth="2" />
              <text x={30 + i * 10} y={y + 18} fill={INK} fontSize="11" fontFamily={MONO}>
                {f}
              </text>
              {i > 1 && <Text x={318} y={y + 18} text={thrown ? (top ? 'throws' : 'stops') : top ? 'returns x' : 'goes on'} end color={thrown ? ORANGE : GREEN} />}
            </g>
          );
        })}
        <path d={`M14 ${FRAMES.length * 34}V20`} stroke={thrown ? ORANGE : GREEN} strokeWidth="2.5" />
        <text x={8} y={196} fill={thrown ? ORANGE : GREEN} fontSize="11" fontWeight="700" fontFamily={MONO}>
          {thrown ? 'CalcException: "there\'s no answer to that ..."' : 'the answer goes back up, and is printed'}
        </text>
      </svg>
      <Say>{thrown ? 'Nothing after the throw runs, in any of these methods: the exception carries the message up until a catch (next lesson).' : 'A real answer: requireFinite gives x straight back.'}</Say>
    </Frame>
  );
}
