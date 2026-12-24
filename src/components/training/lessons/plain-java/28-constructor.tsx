import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';
const STEPS = [
  { code: 'new Calculator(2)', places: '?', memory: '?', say: 'new makes an empty object, then runs the constructor with the 2.' },
  { code: 'this.places = places;', places: '2', memory: '?', say: 'this.places is the field; places alone is the parameter. The 2 goes in the field.' },
  { code: 'this.memory = new Memory();', places: '2', memory: 'a Memory', say: 'The calculator makes its own Memory: every calculator gets a new one.' },
  { code: '(constructor done)', places: '2 🔒', memory: 'a Memory 🔒', say: 'Both fields are final: they’re set now and can never change. Java checked that both got set.' },
];

/** The constructor runs once, as new makes the object, and fills in its fields. */
export function ConstructorBuild(): JSX.Element {
  const [at, setAt] = useState(0);
  const st = STEPS[at];
  const field = (y: number, name: string, v: string) => (
    <g>
      <text x={150} y={y} fill={DIM} fontSize="11" fontFamily={MONO}>
        {name}
      </text>
      <text x={316} y={y} textAnchor="end" fill={v.startsWith('?') ? DIM : GREEN} fontSize="12" fontWeight="700" fontFamily={MONO}>
        {v}
      </text>
    </g>
  );
  return (
    <Frame>
      <div className={s.controls}>
        <button type="button" className="button button--primary button--sm" onClick={() => setAt(at + 1)} disabled={at === STEPS.length - 1}>
          Next line
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => setAt(0)}>
          Start again
        </button>
      </div>
      <svg viewBox="0 0 330 120" className={s.art} role="img" aria-label="The line of code running now on the left, and the new Calculator object on the right with its two fields, places and memory. They start empty, and the constructor fills them in one line at a time. At the end both are locked, because they're final.">
        <rect x={6} y={30} width={130} height={30} rx="5" fill="#1e1e1e" stroke={BLUE} />
        <text x={12} y={50} fill={INK} fontSize="9.5" fontFamily={MONO}>
          {st.code}
        </text>
        <Text x={8} y={20} text="running now" color={DIM} />
        <rect x={142} y={14} width={182} height={92} rx="8" fill="#26282c" stroke={INK} />
        <Text x={233} y={32} text="a Calculator" middle bold />
        {field(62, 'final int places', st.places)}
        {field(90, 'final Memory memory', st.memory)}
      </svg>
      <Say>{st.say}</Say>
    </Frame>
  );
}
