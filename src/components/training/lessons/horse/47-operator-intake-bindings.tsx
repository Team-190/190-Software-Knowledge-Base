import { useState, type JSX } from 'react';
import { BLUE, DIM, ORANGE, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { IntakeSide, OUT } from './intake';

type Who = 'driver' | 'operator';
type State = { extension: string; rollers: string };
type Button = { who: Who; name: string; does: string; down: Partial<State>; up?: Partial<State> };
const BUTTONS: Record<string, Button> = {
  driver: { who: 'driver', name: 'Left bumper', does: 'collect', down: { extension: 'INTAKE', rollers: 'INTAKE' }, up: { rollers: 'IDLE' } },
  stow: { who: 'operator', name: 'Left bumper', does: 'stow', down: { extension: 'STOW', rollers: 'IDLE' } },
  collect: { who: 'operator', name: 'Right bumper', does: 'collect', down: { extension: 'INTAKE', rollers: 'INTAKE' }, up: { rollers: 'IDLE' } },
  in: { who: 'operator', name: 'Left trigger', does: 'rollers in', down: { rollers: 'INTAKE' }, up: { rollers: 'IDLE' } },
  out: { who: 'operator', name: 'Right trigger', does: 'rollers out', down: { rollers: 'EXTAKE' }, up: { rollers: 'IDLE' } },
};

/** Two controllers, one intake. There's no boss: whoever did something last is who the intake listens to. */
export function LastOneWins(): JSX.Element {
  const [held, setHeld] = useState<string[]>([]);
  const [state, setState] = useState<State>({ extension: 'STOW', rollers: 'IDLE' });
  const [last, setLast] = useState<{ key: string; down: boolean }>();
  const flip = (key: string) => {
    const down = !held.includes(key);
    setHeld(down ? [...held, key] : held.filter((k) => k !== key));
    const now = down ? BUTTONS[key].down : BUTTONS[key].up;
    if (!now) return;
    setState({ ...state, ...now });
    setLast({ key, down });
  };
  const b = last && BUTTONS[last.key];
  const other = b && held.some((k) => BUTTONS[k].who !== b.who);
  const say = !b
    ? 'Hold the driver’s bumper. Then, without letting go, press the operator’s stow.'
    : other && last.down
      ? `The ${b.who === 'driver' ? 'operator' : 'driver'} is still holding a button, but the ${b.who} pressed last. The intake did what the ${b.who} said.`
      : other
        ? `The ${b.who} let go, and that set the rollers to IDLE, even though the ${b.who === 'driver' ? 'operator' : 'driver'} is still holding.`
        : `The ${b.who} ${last.down ? `said “${b.does}”` : 'let go, and the rollers went to IDLE'}.`;
  const group = (who: Who, title: string) => (
    <div style={{ display: 'grid', gap: '0.4rem', justifyItems: 'stretch', alignContent: 'start' }} role="group" aria-label={title}>
      <b style={{ color: who === 'driver' ? '#86b6ef' : '#ffb59a' }}>{title}</b>
      {Object.entries(BUTTONS)
        .filter(([, x]) => x.who === who)
        .map(([key, x]) => (
          <button key={key} type="button" aria-pressed={held.includes(key)} style={held.includes(key) ? { background: who === 'driver' ? '#1c5cab' : '#8a4526', borderColor: '#fff' } : undefined} onClick={() => flip(key)}>
            {x.name}: {x.does}
            {held.includes(key) ? ' ●' : ''}
          </button>
        ))}
    </div>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 134" className={s.art} role="img" aria-label="One intake, with its state and who set it last.">
        <rect x="4" y="4" width="322" height="34" rx="7" fill="#26282c" stroke={b ? (b.who === 'driver' ? BLUE : ORANGE) : DIM} strokeWidth="2.5" />
        <Text x={14} y={25} text={`${state.extension} · rollers ${state.rollers}`} bold color="#fff" />
        <Text x={316} y={25} text={b ? `set by the ${b.who}` : 'nobody yet'} end />
        <g transform="translate(0 50)">
          <IntakeSide out={state.extension === 'INTAKE' ? OUT : 0} rollers={state.rollers === 'INTAKE' ? 'in' : state.rollers === 'EXTAKE' ? 'out' : 'off'} />
        </g>
      </svg>
      <p style={{ margin: 0 }}>Click to hold a button. Click again to let go.</p>
      <div className={s.controls} style={{ alignItems: 'start', gap: '1.5rem' }}>
        {group('driver', 'Driver')}
        {group('operator', 'Operator')}
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
