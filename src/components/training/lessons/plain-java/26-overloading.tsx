import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Call = 'one' | 'two';
const MONO = 'var(--ifm-font-family-monospace)';

/** Same name, different parameters: Java picks by what you pass. */
export function OverloadPick(): JSX.Element {
  const [call, setCall] = useState<Call>('one');
  const one = call === 'one';
  const header = (y: number, text: string, on: boolean) => (
    <g>
      <rect x={6} y={y} width={318} height={30} rx="5" fill={on ? '#1d3552' : '#26282c'} stroke={on ? GREEN : DIM} strokeWidth={on ? 2 : 1} />
      <text x={14} y={y + 20} fill={on ? INK : DIM} fontSize="12" fontFamily={MONO}>
        {text}
      </text>
    </g>
  );
  return (
    <Frame>
      <Choice<Call> label="The call" options={[['one', 'number(1/3.0)'], ['two', 'number(1/3.0, 2)']]} value={call} set={setCall} code />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="A call at the top and two number methods below: one that takes only x, and one that takes x and places. An arrow goes from the call to the one whose parameters match what's passed. The one-number method calls the other with DEFAULT_PLACES.">
        <text x={165} y={22} textAnchor="middle" fill={BLUE} fontSize="13" fontWeight="700" fontFamily={MONO}>
          {one ? 'Format.number(1 / 3.0)' : 'Format.number(1 / 3.0, 2)'}
        </text>
        <Arrow from={[165, 30]} to={[one ? 110 : 220, one ? 54 : 104]} color={GREEN} width={2} />
        {header(58, 'number(double x)', one)}
        {header(108, 'number(double x, int places)', !one)}
        {one && <Arrow from={[300, 90]} to={[300, 106]} color={DIM} width={1.5} dashed />}
        <text x={8} y={162} fill={GREEN} fontSize="13" fontWeight="700" fontFamily={MONO}>
          {one ? '→ number(x, DEFAULT_PLACES) → "0.3333"' : '→ "0.33"'}
        </text>
      </svg>
      <Say>{one ? 'One number passed, so the one-parameter version runs, and it hands over to the other with the default places.' : 'A number and an int: that matches the two-parameter version.'}</Say>
    </Frame>
  );
}
