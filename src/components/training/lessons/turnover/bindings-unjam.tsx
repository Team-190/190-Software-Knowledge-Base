import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

/** Two people can each clear a jam. With `.or` it's one trigger, so it only ends when both let go. */
export function EitherOfUs(): JSX.Element {
  const [held, setHeld] = useState({ driver: false, operator: false });
  const [wired, setWired] = useState<'two' | 'or'>('two');
  const [running, setRunning] = useState(false);
  const flip = (who: keyof typeof held) => {
    const now = { ...held, [who]: !held[who] };
    setHeld(now);
    if (now[who]) setRunning(true);
    else if (wired === 'two' || (!now.driver && !now.operator)) setRunning(false);
  };
  const any = held.driver || held.operator;
  const bad = any && !running;
  const pill = (y: number, text: string, on: boolean) => (
    <g>
      <rect x="4" y={y} width="104" height="36" rx="8" fill={on ? '#1c5cab' : '#34373d'} stroke={on ? '#fff' : DIM} strokeWidth="2" />
      <Text x={56} y={y + 22} text={text} middle bold color="#fff" />
    </g>
  );
  const wire = (on: boolean) => ({ fill: 'none', stroke: on ? BLUE : DIM, strokeWidth: 3 });
  return (
    <Frame>
      <Choice<'two' | 'or'>
        label="How the buttons are bound"
        options={[['two', 'Two bindings'], ['or', 'One, with or()']]}
        value={wired}
        set={(v) => {
          setWired(v);
          setHeld({ driver: false, operator: false });
          setRunning(false);
        }}
      />
      <svg viewBox="0 0 330 128" className={s.art} role="img" aria-label="Two buttons wired to the unjam command. With two bindings, either release stops it. With or, it stops when both are let go.">
        {pill(10, 'driver Y', held.driver)}
        {pill(82, 'operator D2', held.operator)}
        {wired === 'or' ? (
          <>
            <path d="M108 28H140V56H152" {...wire(held.driver)} />
            <path d="M108 100H140V72H152" {...wire(held.operator)} />
            <path d="M150 42Q162 64 150 86Q184 86 198 64Q184 42 150 42Z" fill="#34373d" stroke={any ? BLUE : DIM} strokeWidth="2.5" />
            <Text x={172} y={68} text="or" middle bold color="#fff" />
            <path d="M198 64H214" {...wire(any)} />
          </>
        ) : (
          <>
            <path d="M108 28H190V54H214" {...wire(held.driver)} />
            <path d="M108 100H190V74H214" {...wire(held.operator)} />
          </>
        )}
        <rect x="214" y="36" width="112" height="56" rx="8" fill={running ? '#1f7a53' : '#26282c'} stroke={running ? GREEN : bad ? ORANGE : DIM} strokeWidth="2.5" />
        <Text x={270} y={60} text="unjam" middle bold color="#fff" />
        <Text x={270} y={78} text={running ? 'backward' : 'stopped'} middle color={bad ? ORANGE : undefined} />
      </svg>
      <div className={s.controls}>
        {(['driver', 'operator'] as const).map((who) => (
          <button key={who} type="button" aria-pressed={held[who]} style={held[who] ? { background: '#1c5cab' } : undefined} onClick={() => flip(who)}>
            {who === 'driver' ? 'Driver' : 'Operator'}: {held[who] ? 'let go' : 'hold'}
          </button>
        ))}
      </div>
      <Say>{bad ? 'One person let go, and that stopped it for the one who’s still holding.' : held.driver && held.operator ? 'Both are holding. Now let one go.' : running ? (wired === 'or' ? 'Somebody is still holding, so it keeps going.' : 'Now hold the other one too.') : 'Hold both buttons, then let go of one.'}</Say>
    </Frame>
  );
}
