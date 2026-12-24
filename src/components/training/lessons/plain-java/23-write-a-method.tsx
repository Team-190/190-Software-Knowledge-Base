import { useState, type JSX } from 'react';
import { BLUE, DIM, INK } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Part = 'public' | 'static' | 'type' | 'name' | 'params' | 'body';
const PARTS: [Part, string, string][] = [
  ['public', 'public ', 'Who can call it: any class.'],
  ['static', 'static ', 'It belongs to the class, so you call Arithmetic.square(3) without making an Arithmetic.'],
  ['type', 'double ', 'What it gives back. A method that gives nothing back says void here.'],
  ['name', 'square', 'Its name: a verb or what it works out, in camelCase.'],
  ['params', '(double x)', 'What goes in: each with a type and a name. Inside the method, x is whatever the caller passed.'],
  ['body', ' { ... }', 'The code. It has to reach a return with a double, or Java won’t compile it.'],
];
const MONO = 'var(--ifm-font-family-monospace)';

/** A method's header, one part at a time. */
export function MethodMachine(): JSX.Element {
  const [part, setPart] = useState<Part>('type');
  const says = PARTS.find(([p]) => p === part)![2];
  return (
    <Frame>
      <Choice<Part> label="Part" options={PARTS.map(([p, t]) => [p, t.trim().replace(/[{}.\s]+/g, '') || 'body'])} value={part} set={setPart} code />
      <svg viewBox="0 0 330 90" className={s.art} role="img" aria-label="The header public static double square, double x, followed by the body in braces. The part you choose is lit up, and the sentence below says what it means.">
        <rect x={4} y={20} width={322} height={44} rx="6" fill="#1e1e1e" stroke={DIM} />
        <text x={12} y={48} fontSize="13" fontFamily={MONO}>
          {PARTS.map(([p, t]) => (
            <tspan key={p} fill={p === part ? BLUE : INK} fontWeight={p === part ? 700 : 400} textDecoration={p === part ? 'underline' : undefined}>
              {t}
            </tspan>
          ))}
        </text>
      </svg>
      <Say>{says}</Say>
    </Frame>
  );
}
