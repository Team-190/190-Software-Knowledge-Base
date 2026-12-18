import { useId, type JSX, type KeyboardEvent, type ReactNode } from 'react';
import Why from '../Why';
import { PROCESS, type Guide, type StageId } from './guide';
import s from './simulator.module.css';

/** `code` and **bold** in a step's plain text. */
const rich = (text: string): ReactNode[] =>
  text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => (part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));

type Step = { do: string; why: string };
type Props = {
  title: string;
  /** The "Step by step" tab. */
  guide: Guide;
  /** Something to choose first, when the steps depend on it. */
  first?: ReactNode;
  /** What to try, in order, and what to look for. */
  steps: Step[];
  /** A worked example on this made-up mechanism, a line per try. */
  example?: string[];
  /** The mechanism itself: a <Bench>. */
  children: ReactNode;
};

/** The two tabs on top of every tuner. */
function Tabs({ open, set, id }: { open: boolean; set: (open: boolean) => void; id: string }): JSX.Element {
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    set(!open);
    e.currentTarget.querySelectorAll('button')[open ? 0 : 1].focus();
  };
  return (
    <div className={s.tabs} role="tablist" aria-label="Ways to use this simulator" onKeyDown={move}>
      {(['Tune it yourself', 'Step by step'] as const).map((name, i) => {
        const on = open === (i === 1);
        return (
          <button key={name} type="button" role="tab" aria-selected={on} aria-controls={id} tabIndex={on ? 0 : -1} onClick={() => set(i === 1)}>
            {name}
          </button>
        );
      })}
    </div>
  );
}

const MARK = { low: 'Not yet.', right: 'Good.', high: 'Too high.' };
const NAME: Partial<Record<StageId, string>> = { plan: 'The profile', fast: 'The speed', window: 'The window' };

/** One step of the walk-through: what this gain is for, how to find it, and how your number is doing. */
function Walkthrough({ guide: { stages, at, reached, go, verdict, boxes }, first }: { guide: Guide; first?: ReactNode }): JSX.Element {
  const stage = stages[at];
  const { title, job, how } = PROCESS[stage.id];
  const next = stages[at + 1];
  const { stage: about, way } = verdict;
  const gain = next && /^k[A-Z]$/.test(next.id);
  return (
    <>
      <div className={s.walk}>
        <button type="button" disabled={at === 0} onClick={() => go(at - 1)}>
          ← Back
        </button>
        <span>
          Step {at + 1} of {stages.length}
        </span>
        <button type="button" className={s.next} disabled={!next || way !== 'right'} onClick={() => go(at + 1)}>
          {at !== reached || !next ? 'Next →' : next.id === 'plan' ? 'Unlock the profile →' : gain ? `Unlock ${next.id} →` : 'Next →'}
        </button>
      </div>
      {first && <div className={s.first}>{first}</div>}
      <h3>{rich(title)}</h3>
      <p>{rich(job)}</p>
      <p>{rich(stage.unused ?? how)}</p>
      {stage.setup && <p>{rich(stage.setup)}</p>}
      {boxes && !stage.unused && <div className={`${s.group} ${s.limits} ${s.now}`}>{boxes}</div>}
      <p className={s.see} data-way={way} aria-live="polite">
        {(about.good || about.check) && <strong>{about !== stage ? `${NAME[about.id] ?? about.id} isn’t right anymore.` : about.check && way === 'high' ? MARK.low : MARK[way]} </strong>}
        {rich(about[way] ?? '')}
      </p>
    </>
  );
}

/** The page around something to tune: steps to follow or a walk-through, then the mechanism and its graph together. */
export default function Simulator({ title, guide, first, steps, example, children }: Props): JSX.Element {
  const id = useId();
  const { open, setOpen } = guide;
  return (
    <section data-lesson-visual className={s.frame} aria-label={`Simulator: ${title}`}>
      <Tabs open={open} set={setOpen} id={id} />
      <div id={id} role="tabpanel">
        <div className={s.steps}>
          {open ? (
            <Walkthrough guide={guide} first={first} />
          ) : (
            <>
              <h3>{title}</h3>
              {first && <div className={s.first}>{first}</div>}
              <ol>
                {steps.map((x) => (
                  <li key={x.do}>{rich(x.do)}</li>
                ))}
              </ol>
              <Why title="Why each step">
                <ol>
                  {steps.map((x) => (
                    <li key={x.do}>{rich(x.why)}</li>
                  ))}
                </ol>
              </Why>
            </>
          )}
        </div>
        {children}
        {example && !open && (
          <div className={s.example}>
            <Why title="Example, worked through">
              <ol>
                {example.map((x) => (
                  <li key={x}>{rich(x)}</li>
                ))}
              </ol>
            </Why>
          </div>
        )}
      </div>
    </section>
  );
}
