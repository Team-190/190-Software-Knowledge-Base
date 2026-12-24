import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Field = 'instance' | 'static';
const MONO = 'var(--ifm-font-family-monospace)';

/** Each object has its own fields, unless the field is static: then there's one for everyone. */
export function MemoryObjects(): JSX.Element {
  const [field, setField] = useState<Field>('instance');
  const [vals, setVals] = useState<[number, number]>([0, 0]);
  const [last, setLast] = useState('');
  const shared = field === 'static';
  const act = (who: 0 | 1, name: string, f: (v: number) => number) => {
    setLast(`${who ? 'b' : 'a'}.${name}`);
    setVals(([a, b]) => (shared ? [f(who ? b : a), f(who ? b : a)] : who ? [a, f(b)] : [f(a), b]));
  };
  const obj = (x: number, name: string, v: number) => (
    <g>
      <Text x={x + 70} y={18} text={`Memory ${name}`} middle color={BLUE} bold />
      <rect x={x} y={26} width={140} height={64} rx="8" fill="#26282c" stroke={BLUE} strokeWidth="2" />
      <text x={x + 12} y={52} fill={DIM} fontSize="11" fontFamily={MONO}>
        private double value
      </text>
      <text x={x + 70} y={78} textAnchor="middle" fill={INK} fontSize="18" fontWeight="700" fontFamily={MONO}>
        {v}
      </text>
    </g>
  );
  return (
    <Frame>
      <Choice<Field> label="The field is" options={[['instance', 'one per object'], ['static', 'static (a mistake)']]} value={field} set={(f) => (setField(f), setVals([0, 0]), setLast(''))} />
      <svg viewBox="0 0 330 120" className={s.art} role="img" aria-label="Two Memory objects, a and b, each a box with its own value field inside. Buttons add to or clear one of them. With a normal field, only that object's value changes. With a static field, both show the same value, because there's only one.">
        {obj(6, 'a', vals[0])}
        {obj(184, 'b', vals[1])}
        {shared && <path d="M146 58H184" stroke={ORANGE} strokeWidth="3" strokeDasharray="4 3" />}
        {shared && <Text x={165} y={110} text="one value, shared" middle color={ORANGE} bold />}
      </svg>
      <div className={s.controls}>
        <button type="button" className="button button--secondary button--sm" onClick={() => act(0, 'add(5)', (v) => v + 5)}>
          a.add(5)
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => act(1, 'add(2)', (v) => v + 2)}>
          b.add(2)
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => act(0, 'clear()', () => 0)}>
          a.clear()
        </button>
      </div>
      <Say>{!last ? 'Two objects of the same class. Try the buttons.' : shared ? `${last} changed b too: a static field belongs to the class, not to each object.` : `${last} changed only ${last[0]}. Each Memory has its own value.`}</Say>
    </Frame>
  );
}
