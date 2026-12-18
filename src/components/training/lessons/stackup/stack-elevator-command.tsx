import { useState, type JSX } from 'react';
import { GREEN } from '../../figure/art';
import { Frame, Say, useFrames } from '../Frame';
import { Timeline } from '../timeline';
import s from '../lessons.module.css';

type Press = { at: number; to: string };
const SECONDS = 4;

/** The command only sets the goal, and it's over in one loop. The elevator's own periodic keeps it moving. */
export function SetAndDone(): JSX.Element {
  const [presses, setPresses] = useState<Press[]>([]);
  const [t, setT] = useState(0);
  const box = useFrames((dt) => presses.length && t < SECONDS && setT(Math.min(SECONDS, t + dt)));
  const press = (to: string) => {
    if (!presses.length || t >= SECONDS) {
      setPresses([{ at: 0.2, to }]);
      setT(0.2);
    } else setPresses([...presses, { at: t, to }]);
  };
  const moving = presses.map((p, i) => ({ from: p.at, to: Math.min(presses[i + 1]?.at ?? SECONDS, p.at + 1.4), text: `to ${p.to}`, color: GREEN }));
  return (
    <Frame box={box}>
      <div className={s.controls}>
        <button type="button" onClick={() => press('L2')}>
          Press L2
        </button>
        <button type="button" onClick={() => press('L4')}>
          Press L4
        </button>
      </div>
      <Timeline
        aria-label="Two rows over time. Each button press runs the command for one loop, a thin sliver. The elevator, run by its own periodic, keeps moving toward the goal for over a second."
        seconds={SECONDS}
        now={t}
        rows={[
          { name: 'The command', bars: presses.map((p) => ({ from: p.at, to: p.at + 0.06 })) },
          { name: 'Elevator periodic', bars: [{ from: 0, to: SECONDS, idle: true, text: presses.length ? undefined : 'holding its goal' }, ...moving] },
        ]}
      />
      <Say>{presses.length === 0 ? 'Press a height.' : presses.length === 1 ? 'The command was over after one loop. The elevator kept going: periodic holds the goal.' : 'Each press only sets a new goal. The elevator heads for the newest one.'}</Say>
    </Frame>
  );
}
