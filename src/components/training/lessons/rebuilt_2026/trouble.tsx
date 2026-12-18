import { useState, type JSX } from 'react';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Panel, type Keys } from './panel';

/** The panel sorted by what went wrong. Pick a problem, then try to find its key. */
export function Trouble({ keys, problems, start }: { keys: Keys; problems: { problem: string; keys: string[]; fix: string }[]; /** What to say before anything is picked. */ start: string }): JSX.Element {
  const [i, setI] = useState(-1);
  const [tried, setTried] = useState('');
  const now = problems[i];
  const right = now?.keys.includes(tried);
  return (
    <Frame>
      <div className={s.controls} role="group" aria-label="What's needed" style={{ gap: '0.5rem' }}>
        {problems.map((x, k) => (
          <button
            key={x.problem}
            type="button"
            aria-pressed={k === i}
            style={k === i ? { background: '#1c5cab', borderColor: '#86b6ef' } : undefined}
            onClick={() => {
              setI(k);
              setTried('');
            }}
          >
            {x.problem}
          </button>
        ))}
      </div>
      <Panel keys={keys} held={right ? now.keys : tried ? [tried] : []} press={(key, down) => down && setTried(key)} />
      <Say>{!tried ? (now ? 'Which key fixes that? Press it.' : start) : right ? now.fix : `${tried}: ${keys[tried].does}.${now ? ' Try another one.' : ''}`}</Say>
    </Frame>
  );
}
