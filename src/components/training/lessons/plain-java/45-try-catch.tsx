import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Has = 'no' | 'yes';
const MONO = 'var(--ifm-font-family-monospace)';

/** A try/catch in handle catches the mistake, prints it, and lets the loop go round again. */
export function CatchNet(): JSX.Element {
  const [has, setHas] = useState<Has>('no');
  const caught = has === 'yes';
  const out = caught
    ? ['> table x', 'Error: that\'s not a number', '> 2x = 1', 'Error: "2x" can\'t be a name', '> 2 + 3', '5']
    : ['> table x', 'Exception in thread "main"', '  java.lang.NumberFormatException:', '  For input string: "x"', '(the program has stopped)'];
  return (
    <Frame>
      <Choice<Has> label="handle has a try/catch" options={[['no', 'No try/catch'], ['yes', 'try/catch']]} value={has} set={setHas} />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="On the left, the exception rising from respond towards run. Without a try catch it goes past run and stops the whole program, which prints Exception in thread main. With a try catch in handle, it's caught there: an Error line is printed and the loop goes on to the next line, shown in the terminal on the right.">
        {['run()', 'handle(line)', 'respond(line)'].map((f, i) => (
          <g key={f}>
            <rect x={6} y={14 + i * 44} width={120} height={30} rx="5" fill="#26282c" stroke={i === 1 && caught ? GREEN : BLUE} strokeWidth="2" />
            <text x={14} y={34 + i * 44} fill={INK} fontSize="11" fontFamily={MONO}>
              {f}
            </text>
          </g>
        ))}
        {caught && <Text x={66} y={72} text="catch: stops here" middle color={GREEN} bold />}
        <path d={caught ? 'M132 118V64' : 'M132 118V6'} stroke={ORANGE} strokeWidth="2.5" />
        <Text x={66} y={160} text={caught ? 'the loop goes on' : 'nothing catches it'} middle color={caught ? GREEN : ORANGE} bold />
        <rect x={142} y={8} width={182} height={184} rx="5" fill="#111" stroke={DIM} />
        {out.map((l, i) => (
          <text key={i} x={150} y={28 + i * 20} fill={l.startsWith('>') ? DIM : l.startsWith('Error') ? GREEN : l === '5' ? INK : ORANGE} fontSize="10.5" fontFamily={MONO} xmlSpace="preserve">
            {l}
          </text>
        ))}
      </svg>
      <Say>{caught ? 'Each mistake is caught in handle, printed, and forgotten. run never hears about it, so it asks for the next line.' : 'With no catch anywhere, the exception reaches the top and Java stops the program.'}</Say>
    </Frame>
  );
}
