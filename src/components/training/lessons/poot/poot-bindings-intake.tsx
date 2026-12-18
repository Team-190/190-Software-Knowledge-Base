import { useState, type JSX } from 'react';
import { BLUE, GREEN } from '../../figure/art';
import { Frame, Say, useFrames } from '../Frame';
import { Hold } from '../horse/pad';
import { Timeline } from '../timeline';
import s from '../lessons.module.css';

const SPAN = 5;

/** whileTrue runs while it's held and is cancelled on release. onFalse starts on release. */
export function HoldThenLetGo(): JSX.Element {
  const [held, setHeld] = useState(false);
  const [t, setT] = useState(0);
  const [events, setEvents] = useState<{ down: number; up?: number }[]>([]);
  const box = useFrames((dt) => setT((x) => x + dt));
  const now = Math.min(t, SPAN);
  const press = (on: boolean) => {
    setHeld(on);
    if (on) {
      const start = t >= SPAN ? 0 : t;
      if (t >= SPAN) setT(0);
      setEvents((e) => [...(t >= SPAN ? [] : e), { down: start }]);
    } else setEvents((e) => e.map((x, i) => (i === e.length - 1 && x.up === undefined ? { ...x, up: now } : x)));
  };
  return (
    <Frame box={box}>
      <Timeline
        aria-label="Three rows over five seconds: the left trigger, the intake command that runs while it's held, and the handoff command that starts when it's let go."
        seconds={SPAN}
        now={now}
        rows={[
          { name: 'Left trigger', bars: events.map((e) => ({ from: e.down, to: e.up ?? now, color: BLUE })) },
          { name: 'whileTrue: intake', bars: events.map((e) => ({ from: e.down, to: e.up ?? now, text: 'intaking', color: GREEN })) },
          { name: 'onFalse: handoff', bars: events.filter((e) => e.up !== undefined).map((e) => ({ from: e.up!, to: Math.min(e.up! + 1, SPAN), text: 'handoff', color: GREEN })) },
        ]}
      />
      <div className={s.controls}>
        <Hold on={held} set={press}>Hold the left trigger</Hold>
      </div>
      <Say>{held ? 'Held: the intake command runs.' : events.length ? 'Let go: the intake command was cancelled, and the handoff started.' : 'Press and hold, then let go.'}</Say>
    </Frame>
  );
}
