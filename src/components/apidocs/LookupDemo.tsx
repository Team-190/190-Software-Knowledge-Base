import clsx from 'clsx';
import { Fragment, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { entryName, loadApiIndex, urlOf, type ApiEntry, type ApiIndex } from '.';
import { useApiDrawer } from './ApiDrawer';
import ApiSearch, { type SearchPoint } from './ApiSearch';
import ApiViewer, { type TourStep } from './ApiViewer';
import demoData from './demos.json';
import styles from './apidocs.module.css';

type Part = { text: string; label: string };
export type DemoStep =
  | { type: 'think'; say: string }
  | { type: 'search'; text: string; say: string }
  | { type: 'pick'; ref: string; say: string }
  | { type: 'follow'; ref: string; say: string }
  | { type: 'point'; region?: string; member?: string; label?: string; say: string }
  | { type: 'read'; signature: string; parts: Part[]; say: string };
export type Demo = { id: string; title: string; question: string; steps: DemoStep[] };

export const DEMOS = (demoData as { demos: Demo[] }).demos;

const TYPE_MS = 110;
/** How long an arrow shows on a result or link before the demo "clicks" it. A link has to scroll into view first. */
const PULSE_MS = 1600;
const FOLLOW_MS = 2600;
/** Time to read a caption before autoplay moves on. */
const readMs = (s: DemoStep) => 2200 + 38 * s.say.length + (s.type === 'read' ? 2500 : 0);

/** `code` and **bold** in captions. */
function md(text: string): ReactNode {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((p, i) =>
    p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>,
  );
}

const ICONS: Record<DemoStep['type'], string> = { think: '💭', search: '⌨️', pick: '👆', follow: '🔗', point: '👀', read: '📖' };

/** What the screen shows after steps 0..i, with step i's animation at `typed` chars / `picked`. */
function screenAt(steps: DemoStep[], i: number, index: ApiIndex | undefined, typed: number, picked: boolean) {
  let query = '';
  let entry: ApiEntry | undefined;
  let point: SearchPoint | undefined;
  let tour: TourStep[] | undefined;
  for (let k = 0; k <= i; k++) {
    const s = steps[k];
    const now = k === i;
    if (s.type === 'search') {
      query = now ? s.text.slice(0, typed) : s.text;
      if (now && typed < s.text.length) point = { input: 'Type here' };
    }
    let link: TourStep[] | undefined;
    if ((s.type === 'pick' || s.type === 'follow') && index) {
      const e = index.resolve(s.ref);
      if (!e) continue;
      if (now && s.type === 'pick' && !picked) point = { find: e, type: query };
      else if (now && !picked) link = [{ region: `link:${urlOf(e)}`, say: 'Click this', act: true }];
      else entry = e;
    }
    // A point stays lit through the "how to read it" card that follows it; anything else clears it.
    if (s.type === 'point') tour = [{ region: s.member ? `member:${s.member}` : (s.region ?? ''), say: s.label ?? '' }];
    else if (s.type !== 'read') tour = link;
  }
  return { query, entry, point, tour };
}

/**
 * A scripted, self-playing lookup in the real search box and docs viewer (/api/how-to): the query
 * types itself, an arrow shows the right result and it opens, the page scrolls to the part that matters, and a
 * last card breaks the signature into labelled pieces.
 */
export default function LookupDemo({ demo }: { demo: Demo }): JSX.Element {
  const drawer = useApiDrawer();
  const [index, setIndex] = useState<ApiIndex>();
  const [error, setError] = useState<string>();
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(0);
  // The step whose result or link has been "clicked". By step, so the next one never starts as clicked.
  const [pickedStep, setPickedStep] = useState<number>();
  const picked = pickedStep === i;
  const [playing, setPlaying] = useState(false);
  const searchBox = useRef<HTMLDivElement>(null);
  const captions = useRef<HTMLOListElement>(null);
  const steps = demo.steps;
  const step = steps[i];

  useEffect(() => {
    loadApiIndex().then(setIndex, (e: Error) => setError(e.message));
    // The demo's search box is for watching, not typing or clicking.
    searchBox.current?.setAttribute('inert', '');
  }, []);

  // A new example starts from the top.
  useEffect(() => {
    setI(0);
    setPlaying(false);
  }, [demo.id]);

  // Each step starts its own animation from scratch.
  useEffect(() => {
    setTyped(0);
    setPickedStep(undefined);
  }, [i, demo.id]);

  const typing = step.type === 'search' && typed < step.text.length;
  useEffect(() => {
    if (!typing) return undefined;
    const t = setTimeout(() => setTyped((n) => n + 1), TYPE_MS);
    return () => clearTimeout(t);
  }, [typing, typed]);

  const pulsing = (step.type === 'pick' || step.type === 'follow') && !picked;
  useEffect(() => {
    if (!pulsing || !index) return undefined;
    const t = setTimeout(() => setPickedStep(i), step.type === 'follow' ? FOLLOW_MS : PULSE_MS);
    return () => clearTimeout(t);
  }, [pulsing, index, i, step.type]);

  // Autoplay: once this step's animation is done and its caption has been read, go on.
  const busy = typing || pulsing;
  useEffect(() => {
    if (!playing || busy) return undefined;
    if (i >= steps.length - 1) {
      setPlaying(false);
      return undefined;
    }
    const t = setTimeout(() => setI((n) => n + 1), readMs(step));
    return () => clearTimeout(t);
  }, [playing, busy, i, step, steps.length]);

  const screen = useMemo(() => screenAt(steps, i, index, typed, picked), [steps, i, index, typed, picked]);
  const url = screen.entry ? urlOf(screen.entry) : undefined;

  // Keep the current caption in view.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    (card.current ?? captions.current?.querySelector(`[data-step="${i}"]`))?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [i]);

  const go = (n: number) => {
    setPlaying(false);
    setI(Math.max(0, Math.min(steps.length - 1, n)));
  };
  const lastSearch = [...steps].reverse().find((s) => s.type === 'search') as { text: string } | undefined;

  return (
    <div className={styles.demo}>
      <div className={styles.demoControls}>
        <button type="button" className="button button--sm button--primary" onClick={() => (i >= steps.length - 1 ? (setI(0), setPlaying(true)) : setPlaying(!playing))}>
          {playing ? '⏸ Pause' : i >= steps.length - 1 ? '↺ Play again' : i === 0 ? '▶ Play' : '▶ Resume'}
        </button>
        <button type="button" className="button button--sm button--secondary" disabled={i === 0} onClick={() => go(i - 1)}>
          ← Back
        </button>
        <button type="button" className="button button--sm button--secondary" disabled={i >= steps.length - 1} onClick={() => go(i + 1)}>
          Next →
        </button>
        <span className={styles.demoCount}>
          Step {i + 1} of {steps.length}
        </span>
        <button type="button" className={clsx('button button--sm button--link', styles.demoRestart)} onClick={() => go(0)}>
          ↺ Start over
        </button>
      </div>

      <div className={styles.demoBody}>
        <div className={styles.demoScreen} aria-label="Demo: the API docs">
          <div className={styles.demoSearch} ref={searchBox}>
            <ApiSearch query={screen.query} onPick={() => {}} selected={screen.entry ? entryName(screen.entry) : undefined} point={screen.point} readOnly />
          </div>
          <div className={styles.demoViewer}>
            {error && <p className={styles.error}>{error}</p>}
            {url ? (
              <ApiViewer url={url} tour={screen.tour} title={`Demo: ${demo.title}`} />
            ) : (
              <div className={styles.welcomeSmall}>
                <p>The docs page will open here.</p>
              </div>
            )}
          </div>
        </div>

        <div className={styles.demoSide}>
          <p className={styles.demoQuestion}>
            <strong>The question:</strong> {demo.question}
          </p>
          <ol className={styles.demoCaptions} ref={captions}>
            {steps.slice(0, i + 1).map((s, k) => (
              <li key={k} data-step={k} className={clsx(k < i && styles.demoPast)} onClick={() => go(k)}>
                <span className={styles.demoIcon} aria-hidden>
                  {ICONS[s.type]}
                </span>
                <span>{md(s.say)}</span>
              </li>
            ))}
          </ol>
          {step.type === 'read' && (
            <div className={styles.signature} ref={card}>
              <div className={styles.signatureTitle}>How to read it</div>
              <div className={styles.signatureParts}>
                {step.parts.map((p, k) => (
                  <div key={k} className={styles.signaturePart} data-n={k % 5}>
                    <code>{p.text}</code>
                    <span>{p.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {i >= steps.length - 1 && (
            <p className={styles.demoTry}>
              Your turn:{' '}
              <button type="button" className="button button--sm button--outline button--primary" onClick={() => drawer?.openSearch(lastSearch?.text ?? '')}>
                📖 Open the API docs
              </button>{' '}
              and try it yourself.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
