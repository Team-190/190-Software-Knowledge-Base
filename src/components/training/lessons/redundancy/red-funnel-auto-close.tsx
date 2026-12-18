import { useState, type JSX } from 'react';
import { GREEN, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { FunnelTop } from '../reefscape_2025/funnel';

type Where = 'none' | 'funnel' | 'manipulator';

/** While intaking, the funnel decides for itself: close when coral arrives, open once the manipulator has it. */
export function ClapOnCoral(): JSX.Element {
  const [intaking, setIntaking] = useState(true);
  const [where, setWhere] = useState<Where>('none');
  const [goal, setGoal] = useState<'OPENED' | 'CLOSED'>('OPENED');
  const happen = (w: Where) => {
    setWhere(w);
    if (!intaking) return;
    if (w === 'funnel') setGoal('CLOSED');
    if (w === 'manipulator') setGoal('OPENED');
  };
  return (
    <Frame>
      <Check label="Intaking" on={intaking} set={setIntaking} />
      <svg viewBox="0 0 330 176" className={s.art} role="img" aria-label="The funnel from above. When coral arrives the clap daddy swings in to center it; when the manipulator has the coral, it opens for the next one. When not intaking, nothing changes.">
        <FunnelTop x={130} y={166} angle={goal === 'CLOSED' ? 93 : 60} coral={where === 'funnel'} color={GREEN} />
        <Text x={6} y={16} text={`clap daddy: ${goal}`} bold color="#fff" />
        <Text x={324} y={16} text={where === 'manipulator' ? 'coral is in the manipulator' : where === 'funnel' ? 'beam break sees coral' : 'empty'} end color={INK} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => happen('funnel')}>
          Coral drops in
        </button>
        <button type="button" onClick={() => happen('manipulator')}>
          Manipulator has it
        </button>
      </div>
      <Say>{!intaking ? 'Not intaking: the funnel ignores the sensors and keeps whatever goal it had.' : where === 'funnel' ? 'Closed on the coral, which pushes it to the middle.' : where === 'manipulator' ? 'Open again, ready for the next one.' : 'Open, waiting for coral.'}</Say>
    </Frame>
  );
}
