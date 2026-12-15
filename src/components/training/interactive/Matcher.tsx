import clsx from 'clsx';
import { useState, type JSX } from 'react';
import { Button, Controls, Note, Stat, Stats, Toggle } from './ui';
import s from './interactive.module.css';

type Props = {
  /** Pieces of code (or facts), and the job each does. Use other names than the lesson's code. */
  pairs?: { piece: string; job: string }[];
  jobs?: string;
  /** The pieces are plain words, not code. */
  words?: boolean;
  /** Instead of pairs: a list going through a pipeline, with things the reader switches on. */
  pipeline?: { items: { name: string; on: boolean; value: string }[]; fallback: string; stages: [string, string, string] };
};

export default function Matcher({ pairs, jobs = 'What it does', words, pipeline }: Props): JSX.Element {
  return pipeline ? <Pipeline {...pipeline} /> : <Pairs pairs={pairs!} jobs={jobs} words={words} />;
}

/** The same shuffle every time, so the page matches what the server drew. */
const shuffled = (n: number): number[] => {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1, seed = 7; i > 0; i--) {
    seed = (seed * 31 + 11) % 101;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.every((v, i) => v === i) ? order.reverse() : order;
};

function Pairs({ pairs, jobs, words }: { pairs: { piece: string; job: string }[]; jobs: string; words?: boolean }): JSX.Element {
  const [held, setHeld] = useState<number>();
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number>();
  const pick = (job: number) => {
    if (held === undefined || found.includes(job)) return;
    if (held === job) {
      setFound([...found, job]);
      setHeld(undefined);
      setWrong(undefined);
    } else setWrong(job);
  };
  return (
    <>
      <div className={s.match}>
        <div>
          {pairs.map((p, i) => (
            <button key={p.piece} type="button" aria-pressed={held === i} aria-disabled={found.includes(i)} onClick={() => !found.includes(i) && (setHeld(i), setWrong(undefined))}>
              {words ? p.piece : <code>{p.piece}</code>}
              {found.includes(i) && <i className={s.yes}>✓</i>}
            </button>
          ))}
        </div>
        <div aria-label={jobs}>
          {shuffled(pairs.length).map((i) => (
            <button key={i} type="button" aria-disabled={found.includes(i) || held === undefined} className={clsx(wrong === i && s.wrong)} onClick={() => pick(i)}>
              {pairs[i].job}
              {found.includes(i) && <i className={s.yes}>✓</i>}
            </button>
          ))}
        </div>
      </div>
      <Note>
        {found.length === pairs.length
          ? 'All matched.'
          : wrong !== undefined
            ? words ? 'Not that one.' : 'Not that one. What does each word in the piece tell you?'
            : held === undefined
              ? 'Pick one on the left, then its match on the right.'
              : 'Now pick its match.'}
      </Note>
    </>
  );
}

function Pipeline({ items, fallback, stages }: NonNullable<Props['pipeline']>): JSX.Element {
  const [on, setOn] = useState(items.map((i) => i.on));
  const [step, setStep] = useState(0);
  const kept = items.filter((_, i) => on[i]);
  const result = kept[0]?.value ?? fallback;
  const lists = [items.map((i) => i.name), kept.map((i) => i.name), kept.map((i) => i.value), [result]];
  return (
    <>
      <Controls>
        {items.map((it, i) => (
          <Toggle key={it.name} label={it.name} on={on[i]} set={(v) => (setOn(on.map((x, j) => (j === i ? v : x))), setStep(0))} />
        ))}
      </Controls>
      <div className={s.pipe}>
        {lists.map((list, i) => (
          <div key={i} className={clsx(i > step && s.later)}>
            <small>{i === 0 ? 'Start with the whole list' : stages[i - 1]}</small>
            <p>{i > step ? '?' : list.length ? list.map((x, j) => <span key={j}>{x}</span>) : <em>nothing left</em>}</p>
          </div>
        ))}
      </div>
      <div className={s.pads}>
        <Button main disabled={step === 3} onClick={() => setStep(step + 1)}>
          Next step
        </Button>
        <Button onClick={() => setStep(0)}>Back to the start</Button>
      </div>
      <Stats>
        <Stat label="The answer" value={step === 3 ? result : '?'} />
      </Stats>
    </>
  );
}
