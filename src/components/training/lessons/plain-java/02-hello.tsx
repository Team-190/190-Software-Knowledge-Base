import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Call = 'println' | 'print';
const MONO = 'var(--ifm-font-family-monospace)';

/** println ends the line it prints; print doesn't. */
export function PrintLines(): JSX.Element {
  const [first, setFirst] = useState<Call>('println');
  const lines = first === 'println' ? ['FRC 190 Calculator', 'Type 2 + 3, or help.'] : ['FRC 190 CalculatorType 2 + 3, or help.'];
  return (
    <Frame>
      <Choice<Call> label="The first call" options={[['println', 'println'], ['print', 'print']]} value={first} set={setFirst} code />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="Two lines of code on the left, each printing some text. On the right, the terminal shows what they print. With println first, the text is on two lines; with print first, the two pieces run together on one line.">
        <Text x={8} y={16} text="Banner.java" color={DIM} />
        <rect x={6} y={24} width={318} height={50} rx="4" fill="#1e1e1e" stroke={DIM} />
        <text x={14} y={44} fill={INK} fontSize="11" fontFamily={MONO}>
          System.out.<tspan fill={BLUE} fontWeight="700">{first}</tspan>("FRC 190 Calculator");
        </text>
        <text x={14} y={62} fill={INK} fontSize="11" fontFamily={MONO}>
          System.out.println("Type 2 + 3, or help.");
        </text>
        <Text x={8} y={98} text="Terminal" color={DIM} />
        <rect x={6} y={106} width={318} height={58} rx="4" fill="#111" stroke={DIM} />
        {lines.map((l, i) => (
          <text key={l} x={14} y={126 + i * 18} fill={INK} fontSize="11" fontFamily={MONO}>
            {l}
          </text>
        ))}
      </svg>
      <Say>{first === 'println' ? 'println prints, then ends the line, so the next one starts fresh.' : 'print doesn’t end the line, so the second call carries on right after the first.'}</Say>
    </Frame>
  );
}
