import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const MONO = 'var(--ifm-font-family-monospace)';
type State = { ans: number; mem: number; log: string[] };
const KEYS: [string, (s: State) => State][] = [
  ['2 + 3', (s) => ({ ...s, ans: 5, log: [...s.log, '> 2 + 3', '5'] })],
  ['4 * 4', (s) => ({ ...s, ans: 16, log: [...s.log, '> 4 * 4', '16'] })],
  ['m+', (s) => ({ ...s, mem: s.mem + s.ans, log: [...s.log, '> m+', `M = ${s.mem + s.ans}`] })],
  ['m-', (s) => ({ ...s, mem: s.mem - s.ans, log: [...s.log, '> m-', `M = ${s.mem - s.ans}`] })],
  ['mr', (s) => ({ ...s, ans: s.mem, log: [...s.log, '> mr', String(s.mem)] })],
  ['mc', (s) => ({ ...s, mem: 0, log: [...s.log, '> mc', 'M = 0'] })],
];

/** The memory keys, wired to ans and the Memory. */
export function MemoryKeys(): JSX.Element {
  const [st, setSt] = useState<State>({ ans: 0, mem: 0, log: [] });
  const [last, setLast] = useState('');
  return (
    <Frame>
      <div className={s.controls}>
        {KEYS.map(([k, f]) => (
          <button key={k} type="button" className={`button button--sm ${k.startsWith('m') ? 'button--primary' : 'button--secondary'} ${s.code}`} onClick={() => (setSt(f(st)), setLast(k))}>
            {k}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="On the left, the calculator's last answer, ans, and its memory. On the right, the terminal, with the last few lines typed and printed. m+ adds ans to the memory, m- subtracts it, mr makes the memory the new answer, and mc clears it.">
        <rect x={6} y={10} width={110} height={56} rx="6" fill="#26282c" stroke={BLUE} strokeWidth="2" />
        <Text x={16} y={30} text="calc.ans()" color={DIM} />
        <text x={16} y={56} fill={INK} fontSize="18" fontWeight="700" fontFamily={MONO}>
          {st.ans}
        </text>
        <rect x={6} y={78} width={110} height={56} rx="6" fill="#26282c" stroke={GREEN} strokeWidth="2" />
        <Text x={16} y={98} text="calc.memory()" color={DIM} />
        <text x={16} y={124} fill={INK} fontSize="18" fontWeight="700" fontFamily={MONO}>
          {st.mem}
        </text>
        <rect x={126} y={10} width={198} height={124} rx="6" fill="#111" stroke={DIM} />
        {st.log.slice(-6).map((l, i) => (
          <text key={i} x={134} y={30 + i * 18} fill={l.startsWith('>') ? DIM : INK} fontSize="12" fontFamily={MONO}>
            {l}
          </text>
        ))}
      </svg>
      <Say>{last === 'mr' ? 'mr is recorded like any answer, so m+ right after it would add the memory to itself.' : last.startsWith('m') ? `${last} used ans and the Memory, then returned.` : 'Work something out, then try the memory keys.'}</Say>
    </Frame>
  );
}
