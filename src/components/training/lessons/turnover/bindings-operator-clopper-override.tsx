import { useState, type JSX } from 'react';
import { Choice, Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Panel } from '../rebuilt_2026/panel';
import { Hopper, STOPPED, turn, type Volts } from './clopper';

const KEYS = {
  B4: { on: '↑', does: 'floor slowly forward' },
  B5: { on: '↓', does: 'floor slowly backward' },
  C4: { on: '↑', does: 'tunnel forward' },
  C5: { on: '↓', does: 'tunnel backward' },
  D4: { on: '↑', does: 'side rollers forward' },
  D5: { on: '↓', does: 'side rollers backward' },
};
const WHAT: Record<string, Partial<Volts>> = { B4: { floor: 4 }, B5: { floor: -4 }, C4: { top: 9, bottom: 9 }, C5: { top: -9, bottom: -9 }, D4: { side: 6 }, D5: { side: -6 } };

/** An override only covers one part, only while its key is held. Then the robot's own plan is back. */
export function BorrowARoller(): JSX.Element {
  const [plan, setPlan] = useState<'waiting' | 'feeding'>('feeding');
  const [held, setHeld] = useState('');
  const [used, setUsed] = useState(false);
  const [turned, setTurned] = useState(STOPPED);
  const own: Volts = plan === 'feeding' ? { floor: 9, top: 11, bottom: 11, side: 0 } : STOPPED;
  const volts = { ...own, ...WHAT[held] };
  const box = useFrames((dt) => setTurned(turn(turned, volts, dt)));
  return (
    <Frame box={box}>
      <div className={s.controls}>
        <span>The robot is:</span>
        <Choice<'waiting' | 'feeding'> label="What the robot is doing" options={[['waiting', 'Waiting'], ['feeding', 'Feeding']]} value={plan} set={setPlan} />
      </div>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="Turnover's hopper from above. Holding a key changes one set of rollers. Letting go gives them back to whatever the robot was doing.">
        <Hopper id="borrow" volts={volts} turned={turned} mark={held[0] === 'B' ? 'floor' : held[0] === 'C' ? 'top' : held ? 'side' : undefined} fuel={[[122, 124], [154, 114], [188, 126], [138, 156], [174, 154]]} />
      </svg>
      <Panel
        keys={KEYS}
        held={held ? [held] : []}
        press={(key, down) => {
          setHeld(down ? key : '');
          setUsed(true);
        }}
      />
      <Say>
        {held
          ? `${held}: ${KEYS[held as keyof typeof KEYS].does}. The other rollers do what they did before.`
          : !used
            ? 'Hold B5, and watch only the floor change. Then let go.'
            : plan === 'feeding'
              ? 'You let go, and it went back to feeding by itself. The override command cleans up when it ends.'
              : 'You let go, and it stopped, because the robot was waiting. Now try it while it’s feeding.'}
      </Say>
    </Frame>
  );
}
