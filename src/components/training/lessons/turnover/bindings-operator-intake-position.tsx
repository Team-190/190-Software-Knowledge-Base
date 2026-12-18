import { useState, type JSX } from 'react';
import { calm, Frame, Say, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from '../rebuilt_2026/fourbar';
import { Panel } from '../rebuilt_2026/panel';

const KEYS = {
  B1: { on: 'stow', does: 'stow' },
  B2: { on: '−', does: 'stow position down' },
  B3: { on: '+', does: 'stow position up' },
  C1: { on: 'out', does: 'deploy' },
  C2: { on: '−', does: 'collect position down' },
  C3: { on: '+', does: 'collect position up' },
};
const STEP = 4;
const START = { stow: 0, out: 0 };

/** A nudge changes where a position is, so it counts for the next time too. */
export function MoveTheMark(): JSX.Element {
  const [held, setHeld] = useState<string[]>([]);
  const [state, setState] = useState<'stow' | 'out'>('out');
  const [by, setBy] = useState(START);
  const [at, setAt] = useState(DOWN);
  const [last, setLast] = useState('');
  const spot = (v: typeof START) => ({ stow: IN + 14 + v.stow * STEP, out: DOWN - 14 + v.out * STEP });
  const goal = spot(by)[state];
  const box = useFrames((dt) => at !== goal && setAt(toward(at, goal, dt * 130)));
  const press = (key: string, down: boolean) => {
    setHeld(down ? [key] : []);
    if (!down) return;
    const to = key[0] === 'B' ? 'stow' : 'out';
    const way = { 2: -1, 3: 1 }[key[1]] ?? 0;
    const now = { ...by, [to]: Math.max(-3, Math.min(3, by[to] + way)) };
    setBy(now);
    setState(to);
    setLast(key);
    if (calm()) setAt(spot(now)[to]);
  };
  const name = state === 'stow' ? 'stow' : 'collect';
  const moved = by[state];
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The intake from the side. A faint copy shows where its position was before any nudges.">
        {moved !== 0 && <Linkage position={spot(START)[state]} faint />}
        <Linkage position={at} />
      </svg>
      <Panel keys={KEYS} held={held} press={press} />
      <Say>
        {!last
          ? 'Press C3 twice, stow, then go out again.'
          : last[1] === '1'
            ? moved
              ? `It went to ${name}, nudged ${Math.abs(moved)} ${Math.abs(moved) === 1 ? 'step' : 'steps'}. The change is still there.`
              : `It went to ${name}, right where the constants say.`
            : `The ${name} position itself moved, and the intake went there. The faint one is where it used to be.`}
      </Say>
    </Frame>
  );
}
