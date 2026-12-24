import clsx from 'clsx';
import { Fragment, useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';
import { entryName, loadApiIndex, urlOf, type ApiEntry, type ApiIndex } from '.';
import ApiSearch, { type SearchPoint } from './ApiSearch';
import ApiViewer, { type TourStep } from './ApiViewer';
import tourData from './apiTour.json';
import styles from './apidocs.module.css';

export type ApiTourStep = { title: string; say: string; open?: string; point?: string; act?: string; libraries?: string; wait?: { pick?: string; page?: string; via?: string } };
export type ApiTourQuestion = { ask: string; answer: string; hint: string };
const { steps: STEPS, quiz: QUIZ } = tourData as { steps: ApiTourStep[]; quiz: ApiTourQuestion[] };

/** Set once the student has answered every question, so the /api page can say the tour is done. */
export const API_TOUR_DONE = 'frc190-api-tour-done';

/** `code` and **bold**. */
function md(text: string): ReactNode {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((p, i) =>
    p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>,
  );
}

const page = (u: string) => u.split('#')[0];

/**
 * The API docs tour (/api/tour): the real search and docs pages, one part at a time. Where a step
 * says to do something (search and open a class, follow a link), it waits until you have. Then five
 * things to find yourself, each checked against what you open.
 */
export default function ApiTour(): JSX.Element {
  const [index, setIndex] = useState<ApiIndex>();
  const [error, setError] = useState<string>();
  const [i, setI] = useState(0);
  const [url, setUrl] = useState<string>();
  const [selected, setSelected] = useState<string>();
  const [doneWaits, setDoneWaits] = useState<Set<number>>(new Set());
  // The quiz: which question, what was last picked, which are right.
  const [q, setQ] = useState(0);
  const [right, setRight] = useState<Set<number>>(new Set());
  const [tried, setTried] = useState<string>();
  const [hint, setHint] = useState(false);
  const quizzing = i >= STEPS.length;
  const step = STEPS[Math.min(i, STEPS.length - 1)];

  useEffect(() => {
    loadApiIndex().then(setIndex, (e: Error) => setError(e.message));
  }, []);

  const want = useMemo(() => {
    if (!index || quizzing) return undefined;
    const ref = step.wait?.pick ?? step.wait?.page;
    const e = ref ? index.resolve(ref) : undefined;
    return e ? page(urlOf(e)) : undefined;
  }, [index, step, quizzing]);
  const waiting = !!want && !doneWaits.has(i);

  // A step that opens a page opens it when you get to it.
  useEffect(() => {
    if (!index || quizzing || !step.open) return;
    const e = index.resolve(step.open);
    if (e) {
      setUrl(urlOf(e));
      setSelected(entryName(e));
    }
  }, [index, i, step, quizzing]);

  const arrive = (u: string, how: 'pick' | 'page') => {
    if (!waiting || page(u) !== want) return;
    if ((how === 'pick' && step.wait?.pick) || step.wait?.page) setDoneWaits((d) => new Set(d).add(i));
  };

  const pick = (e: ApiEntry) => {
    const u = urlOf(e);
    setUrl(u);
    setSelected(entryName(e));
    arrive(u, 'pick');
    if (quizzing && index) {
      const answer = index.resolve(QUIZ[q].answer);
      if (answer && u === urlOf(answer)) {
        const next = new Set(right).add(q);
        setRight(next);
        setTried(undefined);
        setHint(false);
        if (next.size === QUIZ.length) localStorage.setItem(API_TOUR_DONE, '1');
      } else setTried(entryName(e));
    }
  };

  const go = (n: number) => {
    setI(Math.max(0, Math.min(STEPS.length, n)));
  };

  // What to use next, with an arrow: the search until the page is found, then the link inside it.
  // The questions get none: finding it is the point.
  const via = index && waiting && step.wait?.via ? index.resolve(step.wait.via) : undefined;
  const onVia = !!via && !!url && page(url) === page(urlOf(via));
  const searchPoint = useMemo<SearchPoint | undefined>(() => {
    if (!index || quizzing) return undefined;
    if (step.libraries) {
      const e = index.resolve(step.libraries);
      return e && { libraries: e };
    }
    const find = waiting && !onVia ? (via ?? (step.wait?.pick ? index.resolve(step.wait.pick) : undefined)) : undefined;
    return find && { find, type: find.kind === 'type' ? find.name : find.label };
  }, [index, step, quizzing, waiting, via, onVia]);
  const hasPage = !!url;
  const tour = useMemo<TourStep[] | undefined>(() => {
    if (quizzing || !hasPage) return undefined;
    if (onVia && want) return [{ region: `link:${want}`, say: 'Click this link', act: true }];
    return step.point ? [{ region: step.point, say: step.act ?? step.title, act: !!step.act }] : undefined;
  }, [step, quizzing, hasPage, onVia, want]);
  const allRight = right.size === QUIZ.length;

  return (
    <div className={styles.demo}>
      <div className={styles.demoControls}>
        <button type="button" className="button button--sm button--secondary" disabled={i === 0} onClick={() => go(i - 1)}>
          ← Back
        </button>
        <button type="button" className="button button--sm button--primary" disabled={quizzing || waiting} onClick={() => go(i + 1)}>
          {i === STEPS.length - 1 ? 'To the questions →' : 'Next →'}
        </button>
        {waiting && (
          <button type="button" className="button button--sm button--link" onClick={() => setDoneWaits((d) => new Set(d).add(i))}>
            Skip this one
          </button>
        )}
        <span className={styles.demoCount}>{quizzing ? `Find it yourself: ${right.size} of ${QUIZ.length}` : `Step ${i + 1} of ${STEPS.length}`}</span>
      </div>
      <div className={styles.demoBody}>
        <div className={styles.demoScreen} style={{ userSelect: 'auto' }}>
          <div className={styles.demoSearch}>
            <ApiSearch onPick={pick} selected={selected} point={searchPoint} />
          </div>
          <div className={styles.demoViewer}>
            {error && <p className={styles.error}>{error}</p>}
            {url ? (
              <ApiViewer url={url} tour={tour} title="The API docs" onNavigate={(u) => (setUrl(u), arrive(u, 'page'))} />
            ) : (
              <div className={styles.welcomeSmall}>
                <p>The docs page you open shows here.</p>
              </div>
            )}
          </div>
        </div>
        <div className={styles.demoSide}>
          {!quizzing ? (
            <>
              <h3 className={styles.tourTitle}>{step.title}</h3>
              <p className={styles.tourSay}>{md(step.say)}</p>
              {want && <p className={clsx(styles.tourWait, !waiting && styles.tourDone)}>{waiting ? 'Waiting for you to do it…' : '✓ Done'}</p>}
            </>
          ) : (
            <>
              <h3 className={styles.tourTitle}>Find it yourself</h3>
              <p className={styles.tourSay}>Use the search, open the class, read its summary. When you've found it, click it in the search results (members are listed under the classes).</p>
              <ol className={styles.tourQuiz}>
                {QUIZ.map((x, k) => (
                  <li key={x.ask} className={clsx(k === q && styles.tourQuizOn, right.has(k) && styles.tourDone)}>
                    <button type="button" className="button button--link" onClick={() => (setQ(k), setTried(undefined), setHint(false))}>
                      {right.has(k) ? '✓ ' : ''}
                      {x.ask}
                    </button>
                  </li>
                ))}
              </ol>
              {!right.has(q) && tried && <p className={styles.tourWait}>Not that one: you opened {tried}. Keep looking.</p>}
              {!right.has(q) &&
                (hint ? (
                  <p className={styles.tourSay}>💡 {QUIZ[q].hint}</p>
                ) : (
                  <button type="button" className="button button--sm button--secondary" onClick={() => setHint(true)}>
                    A hint
                  </button>
                ))}
              {right.has(q) && !allRight && (
                <button type="button" className="button button--sm button--primary" onClick={() => setQ(QUIZ.findIndex((_, k) => !right.has(k)))}>
                  Next question
                </button>
              )}
              {allRight && <p className={clsx(styles.tourWait, styles.tourDone)}>All five found. You can read API docs: you'll use them in every lesson.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
