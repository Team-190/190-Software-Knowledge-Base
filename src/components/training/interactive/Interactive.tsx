import clsx from 'clsx';
import { useState, type ComponentType, type JSX } from 'react';
import CommandTimeline from './CommandTimeline';
import CurveExplorer from './CurveExplorer';
import FieldCanvas from './FieldCanvas';
import IOFlow from './IOFlow';
import LoopStepper from './LoopStepper';
import Matcher from './Matcher';
import Mechanism from './Mechanism';
import StateMachine from './StateMachine';
import UnitConverter from './UnitConverter';
import s from './interactive.module.css';

/** skills.yml names one of these for every skill; training.mjs checks the names against ENGINES there. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each engine types its own settings; `pages --check` validates them
const ENGINES: Record<string, ComponentType<any>> = {
  mechanism: Mechanism,
  io: IOFlow,
  commands: CommandTimeline,
  states: StateMachine,
  field: FieldCanvas,
  loop: LoopStepper,
  curve: CurveExplorer,
  match: Matcher,
  units: UnitConverter,
};

type Props = {
  engine: keyof typeof ENGINES;
  /** What to predict before trying. */
  ask: string;
  options: string[];
  answer: number;
  /** What happened, and why. Shown once they've tried it. */
  because: string;
  /** What to do, in a sentence. */
  todo?: string;
  with: object;
};

/** `code` in a lesson's plain-text settings. */
const rich = (text: string): (string | JSX.Element)[] => text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));

/** Predict, try it, then see what happened. Nothing is graded or saved. */
export default function Interactive({ engine, ask, options, answer, because, todo, with: settings }: Props): JSX.Element {
  const [picked, setPicked] = useState<number>();
  const [shown, setShown] = useState(false);
  const Engine = ENGINES[engine];
  return (
    <section className={s.frame} aria-label="Try it">
      <div className={s.ask}>
        <span className={s.badge}>Try it</span>
        <p>{rich(ask)}</p>
        <div className={s.options} role="group" aria-label="Your prediction">
          {options.map((o, i) => (
            <button key={o} type="button" disabled={shown} aria-pressed={picked === i} className={clsx(shown && i === answer && s.right, shown && i === picked && i !== answer && s.wrong)} onClick={() => setPicked(i)}>
              {rich(o)}
            </button>
          ))}
        </div>
      </div>
      <div className={s.body}>
        {todo && <p className={s.todo}>{rich(todo)}</p>}
        <Engine {...settings} />
      </div>
      <div className={s.after} aria-live="polite">
        {shown ? (
          <p>
            <strong>{picked === answer ? '✅ You called it.' : '💡 Not what you predicted?'}</strong> {rich(because)}
          </p>
        ) : (
          <>
            <span>{picked === undefined ? 'Make a guess, then try it.' : 'Now try it. Were you right?'}</span>
            <button type="button" className={s.button} disabled={picked === undefined} onClick={() => setShown(true)}>
              What happened?
            </button>
          </>
        )}
      </div>
    </section>
  );
}
