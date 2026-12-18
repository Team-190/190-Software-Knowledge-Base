import { useState, type JSX } from 'react';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts } from '../parts';

const ASKS = ['SCORE_OR_FEED', 'SCORE_NO_ROLLER', 'STOP_OVERRIDE_ROLLER'];
/** The path only knows a name. If the code registered it even slightly differently, nothing runs. */
export function LetterForLetter(): JSX.Element {
  const [i, setI] = useState('0');
  const [typed, setTyped] = useState('Score_Or_Feed');
  const asks = ASKS[+i];
  const same = typed === asks;
  return (
    <Frame>
      <div className={s.controls}>
        <span>The path asks for:</span>
        <Choice<string> label="The name in the path" options={ASKS.map((name, k) => [`${k}`, name])} value={i} set={setI} code />
      </div>
      <label className={s.controls}>
        <span>The code registers:</span>
        <input type="text" value={typed} spellCheck={false} autoCapitalize="off" onChange={(e) => setTyped(e.target.value)} style={{ font: 'inherit', fontFamily: 'var(--ifm-font-family-monospace)', width: '15rem', maxWidth: '100%', padding: '0.3rem 0.5rem', borderRadius: 6, background: '#1a1a1a', color: '#fff', border: `2px solid ${same ? '#2fa873' : '#e0703f'}` }} />
      </label>
      <svg viewBox="0 0 330 74" className={s.art} role="img" aria-label={same ? 'The names match, so the command runs.' : 'The names don’t match, so nothing runs.'}>
        <Parts
          rows={[
            { name: 'PathPlanner', does: same ? 'found it' : 'no command with that name', is: same ? 'good' : 'bad' },
            { name: 'Robot', does: same ? 'runs your command' : 'drives on, does nothing', is: same ? 'good' : 'bad' },
          ]}
        />
      </svg>
      <Say>{same ? 'Every letter matches. Now pick another name.' : typed.toUpperCase().replace(/[^A-Z]/g, '') === asks.replace(/_/g, '') ? 'So close. Capitals and underscores count too.' : 'The code still builds. The only clue is a warning in the log.'}</Say>
    </Frame>
  );
}
