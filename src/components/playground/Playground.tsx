import OriginalCodeBlock from '@theme-original/CodeBlock';
import clsx from 'clsx';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import Graph, { type Band, type Series } from '../graph/Graph';
import type { Mark } from './Editor';
import styles from './playground.module.css';
import { canRun, compile, run, type Ended, type Out, type Point } from './runner';
import { splitSetup, tidy, wrap, type Place } from './wrap';

const Editor = lazy(() => import('./Editor'));

type Props = {
  /** The whole fence, with any `// #setup` part. */
  source: string;
  title?: string;
  /** What's typed in the input box to start with (a fence's input="…"). */
  input?: string;
};
type State = 'idle' | 'compiling' | 'running';
type Tab = 'console' | 'problems' | 'graph';
type Found = { place?: Place; message: string; warning?: boolean };

const ENDINGS: Record<NonNullable<Ended['stopped']>, string> = {
  student: 'Stopped.',
  time: 'Stopped after 20 seconds. Does it have a loop that never ends?',
  output: 'Stopped: it printed too much to show. Does it have a loop that never ends?',
};

/** A name for this snippet's saved edits: the page and what the snippet started as. */
function keyOf(source: string): string {
  let h = 5381;
  for (let i = 0; i < source.length; i++) h = ((h * 33) ^ source.charCodeAt(i)) >>> 0;
  return `frc190.snippet.${window.location.pathname.replace(/\/$/, '')}.${h.toString(36)}`;
}

/** Logged values as graphs. Lines share an axis only when they're of similar size, so a small one isn't flattened. */
export function plots(points: Point[]): { series: Series[]; bands: Band[] }[] {
  const series = new Map<string, Series>();
  const bands = new Map<string, Band>();
  for (const { key, t, value } of points) {
    if (typeof value === 'number') {
      if (!series.has(key)) series.set(key, { name: key, points: [], goal: /\b(goal|setpoint|profile|target)\b/i.test(key) });
      series.get(key)!.points.push([t, value]);
    } else {
      if (!bands.has(key)) bands.set(key, { name: key, points: [] });
      bands.get(key)!.points.push([t, value]);
    }
  }
  const groups: { size: number; series: Series[]; bands: Band[] }[] = [];
  const sized = [...series.values()].map((s) => ({ s, size: s.points.reduce((m, p) => Math.max(m, Math.abs(p[1])), 0) }));
  // Biggest first, so a line that never left zero lands on a graph with something to compare it to.
  for (const { s, size: peak } of sized.sort((a, b) => b.size - a.size)) {
    const size = peak || groups[0]?.size || 1;
    const near = groups.find((g) => g.series.length < 4 && size / g.size <= 4 && g.size / size <= 4);
    if (near) near.series.push(s);
    else groups.push({ size, series: [s], bands: [] });
  }
  if (bands.size) {
    if (!groups.length) groups.push({ size: 1, series: [], bands: [] });
    groups[0].bands = [...bands.values()];
  }
  return groups;
}

/**
 * A snippet students can change and run. Java is compiled and run in their browser
 * (platform/java-playground); their edits stay in it too. Until it's on screen, and in a browser
 * that can't run it, it's the site's ordinary code block.
 */
export default function Playground({ source, title, input: startInput = '' }: Props): JSX.Element {
  const { setup, code: original } = useMemo(() => splitSetup(source), [source]);
  const [code, setCode] = useState(original);
  const [input, setInput] = useState(startInput);
  const [live, setLive] = useState(false);
  const [state, setState] = useState<State>('idle');
  const [first, setFirst] = useState(true);
  const [out, setOut] = useState<Out[]>();
  const [points, setPoints] = useState<Point[]>([]);
  const [ended, setEnded] = useState<Ended>();
  const [found, setFound] = useState<Found[]>([]);
  const [failed, setFailed] = useState<string>();
  const [tab, setTab] = useState<Tab>('console');
  const root = useRef<HTMLDivElement>(null);
  const job = useRef<{ stop: () => void } | undefined>(undefined);
  const turn = useRef(0);

  // Becomes an editor as it nears the screen.
  useEffect(() => {
    if (!canRun()) return undefined;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        try {
          const saved = window.localStorage.getItem(keyOf(source));
          if (saved !== null) setCode(saved);
        } catch {
          /* storage blocked: it starts from the original */
        }
        setLive(true);
      },
      { rootMargin: '400px' },
    );
    seen.observe(root.current!);
    return () => {
      seen.disconnect();
      turn.current += 1;
      job.current?.stop();
    };
  }, [source]);

  const change = useCallback(
    (next: string) => {
      setCode(next);
      setFound((f) => (f.length ? [] : f));
      try {
        if (next === original) window.localStorage.removeItem(keyOf(source));
        else window.localStorage.setItem(keyOf(source), next);
      } catch {
        /* storage full or blocked: the edit just won't be there next time */
      }
    },
    [original, source],
  );

  const stop = () => {
    turn.current += 1;
    if (job.current) job.current.stop();
    else setState('idle');
    job.current = undefined;
  };

  const start = async () => {
    job.current?.stop();
    const mine = ++turn.current;
    const program = wrap(code, setup, input.endsWith('\n') ? input : `${input}\n`);
    setOut([]);
    setPoints([]);
    setEnded(undefined);
    setFailed(undefined);
    setFound(program.problems);
    if (program.problems.length) {
      setTab('problems');
      setState('idle');
      return;
    }
    setTab('console');
    setState('compiling');
    const r = await compile(program);
    if (mine !== turn.current) return;
    setFirst(false);
    const list: Found[] = r.problems.map((p) => ({
      place: p.file?.endsWith('Snippet.java') ? program.place(p.line) : undefined,
      message: tidy(p.message),
      warning: p.severity !== 'error',
    }));
    setFound(list);
    if (!r.ok || !r.wasm) {
      if (r.failed || !list.length) setFailed(r.failed ?? 'the compiler gave no reason');
      setTab('problems');
      setState('idle');
      return;
    }
    setState('running');
    let graphed = false;
    job.current = run(r.wasm, {
      out: (o) => setOut((old) => [...(old ?? []), ...o]),
      points: (p) => {
        setPoints((old) => [...old, ...p]);
        if (!graphed) setTab('graph');
        graphed = true;
      },
      end: (e) => {
        job.current = undefined;
        setEnded(e);
        setState('idle');
        if (e.threw) setTab('console');
      },
    });
  };

  // The end of the output is the part that matters: the exception, or why it was stopped.
  const consoleEnd = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (ended && consoleEnd.current) consoleEnd.current.scrollTop = consoleEnd.current.scrollHeight;
  }, [ended]);

  const program = useMemo(() => wrap(code, setup), [code, setup]);
  const marks: Mark[] = useMemo(() => found.filter((f) => f.place?.part === 'code').map((f) => ({ line: f.place!.line, message: f.message, warning: f.warning })), [found]);
  const graphs = useMemo(() => plots(points), [points]);
  const tabs: { id: Tab; name: string }[] = [
    { id: 'console', name: 'Console' },
    ...(found.length || failed ? [{ id: 'problems' as const, name: `Problems${found.length ? ` (${found.length})` : ''}` }] : []),
    ...(points.length ? [{ id: 'graph' as const, name: 'Graph' }] : []),
  ];
  const current = tabs.some((t) => t.id === tab) ? tab : 'console';

  return (
    <div ref={root} className={clsx(styles.playground, !live && styles.asleep)}>
      {live && (
        <div className={styles.bar}>
          <span className={styles.name}>{title ?? 'Java'}</span>
          {code !== original && (
            <button type="button" onClick={() => change(original)}>
              Reset
            </button>
          )}
          {state === 'idle' ? (
            <button type="button" className={styles.run} onClick={() => void start()} title="Ctrl+Enter">
              <span aria-hidden>▶</span> Run
            </button>
          ) : (
            <button type="button" className={styles.stop} onClick={stop}>
              <span aria-hidden>■</span> Stop
            </button>
          )}
        </div>
      )}
      {setup && live && (
        <details className={styles.setup}>
          <summary>Already set up for you</summary>
          <OriginalCodeBlock language="java">{setup}</OriginalCodeBlock>
        </details>
      )}
      {live ? (
        <Suspense fallback={<OriginalCodeBlock language="java">{code}</OriginalCodeBlock>}>
          <Editor code={code} marks={marks} label={`${title ?? 'Java snippet'}, editable`} onChange={change} onRun={() => void start()} />
        </Suspense>
      ) : (
        <OriginalCodeBlock language="java" title={title}>
          {original}
        </OriginalCodeBlock>
      )}
      {live && program.reads && (
        <label className={styles.input}>
          What to type in, one answer per line:
          <textarea rows={Math.max(2, input.split('\n').length)} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </label>
      )}
      {live && out && (
        <div className={styles.output}>
          {tabs.length > 1 && (
            <div className={styles.tabs} role="tablist" aria-label="Output">
              {tabs.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={t.id === current} onClick={() => setTab(t.id)}>
                  {t.name}
                </button>
              ))}
            </div>
          )}
          <div aria-live="polite">
            {current === 'console' && (
              <pre ref={consoleEnd} className={styles.console}>
                {out.map((o, i) => (
                  <span key={i} className={o.err ? styles.err : undefined}>
                    {o.text}
                  </span>
                ))}
                {state === 'compiling' && <span className={styles.note}>{first ? 'Getting the Java compiler (only the first time)…' : 'Compiling…'}</span>}
                {state === 'running' && !out.length && <span className={styles.note}>Running…</span>}
                {ended && (ended.stopped || !out.length || ended.exit !== undefined) && (
                  <span className={styles.note}>{ended.stopped ? ENDINGS[ended.stopped] : ended.exit !== undefined ? `The program exited with code ${ended.exit}.` : 'It ran, and printed nothing.'}</span>
                )}
              </pre>
            )}
            {current === 'problems' && (
              <ul className={styles.problems}>
                {found.map((f, i) => (
                  <li key={i} className={f.warning ? styles.warning : undefined}>
                    {f.place && <strong>{f.place.part === 'setup' ? 'Setup line' : 'Line'} {f.place.line}</strong>}
                    <span>{f.message}</span>
                  </li>
                ))}
                {failed && (
                  <li>
                    <span>This snippet could not run in this browser: {failed}. Reload the page and try once more.</span>
                  </li>
                )}
              </ul>
            )}
            {current === 'graph' && graphs.map((g, i) => <Graph key={i} series={g.series} bands={g.bands} label={`Logged over time: ${[...g.series, ...g.bands].map((s) => s.name).join(', ')}`} height={180} table />)}
          </div>
        </div>
      )}
    </div>
  );
}
