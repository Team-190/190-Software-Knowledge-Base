import clsx from 'clsx';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import styles from './tour.module.css';

/**
 * Parts of VS Code a tour step can point at. VS Code is another site in an iframe, so the page can't
 * measure inside it: these are its default layout (a 35 px title bar, a 48 px activity bar, the
 * sidebar, the panel, a 22 px status bar), as fractions of the iframe. The extension first shows
 * the part (`action`), so it's where the spotlight says.
 */
export type VsRegion = 'whole' | 'titleBar' | 'activityBar' | 'sidebar' | 'editor' | 'panel' | 'statusBar' | 'statusLeft' | 'statusRight' | 'palette';

/** What VS Code shows for a step (platform/server `TourAction`). */
export type TourAction = 'explorer' | 'search' | 'scm' | 'open' | 'focusEditor' | 'problems' | 'output' | 'terminal' | 'closePanel' | 'palette' | 'closePalette' | 'shortcuts';
/** What the IDE page shows for a step. */
export type PageAction = 'showLesson' | 'showCode' | 'openDocs' | 'closeDocs';

export type TourStep = {
  id: string;
  title: string;
  /** Paragraphs, with `code`, **bold** and [[Key]] for a key. */
  body: string[];
  /** A part of the IDE page (its `data-tour` name) or of VS Code; none: the card in the middle. */
  target?: { page: string } | { vscode: VsRegion };
  /** Shown in VS Code first. */
  action?: TourAction;
  file?: string;
  /** Shown on the page first. */
  page?: PageAction;
  /** A hands-on step: Next waits for this from VS Code (extension `tourEvent`). */
  wait?: { event: (e: string) => boolean; doing: string };
};

type Rect = { x: number; y: number; w: number; h: number };

const TITLE = 35;
const ACTIVITY = 48;
const STATUS = 22;

function vsRect(region: VsRegion, f: DOMRect): Rect {
  const side = Math.min(300, f.width * 0.32);
  const body = f.height - TITLE - STATUS;
  const panel = Math.round(body * 0.36);
  const r = (x: number, y: number, w: number, h: number): Rect => ({ x: f.left + x, y: f.top + y, w, h });
  switch (region) {
    case 'whole':
      return r(0, 0, f.width, f.height);
    case 'titleBar':
      return r(0, 0, f.width, TITLE);
    case 'activityBar':
      return r(0, TITLE, ACTIVITY, body);
    case 'sidebar':
      return r(ACTIVITY, TITLE, side, body);
    case 'editor':
      return r(ACTIVITY + side, TITLE, f.width - ACTIVITY - side, body - panel);
    case 'panel':
      return r(ACTIVITY + side, f.height - STATUS - panel, f.width - ACTIVITY - side, panel);
    case 'statusBar':
      return r(0, f.height - STATUS, f.width, STATUS);
    case 'statusLeft':
      return r(0, f.height - STATUS, f.width * 0.45, STATUS);
    case 'statusRight':
      return r(f.width * 0.4, f.height - STATUS, f.width * 0.6, STATUS);
    case 'palette':
      return r(f.width * 0.18, 0, f.width * 0.64, Math.min(420, f.height * 0.55));
  }
}

/** `code`, **bold** and [[Key]] in a step's text. */
export function rich(text: string): ReactNode {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\])/).map((p, i) =>
    p.startsWith('`') ? (
      <code key={i}>{p.slice(1, -1)}</code>
    ) : p.startsWith('**') ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : p.startsWith('[[') ? (
      <kbd key={i}>{p.slice(2, -2)}</kbd>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}

type Props = {
  steps: TourStep[];
  /** The VS Code iframe, for steps about a part of it. */
  vscodeFrame: () => HTMLIFrameElement | null;
  /** The latest thing the student did in VS Code; `n` counts, so the same event twice is two. */
  event?: { event: string; n: number };
  onVsCode: (action: TourAction, file?: string) => void;
  onPage: (action: PageAction) => void;
  /** Every step shown, for the mentors' page. */
  onStep: (index: number, step: TourStep) => void;
  onClose: (finished: boolean) => void;
};

/**
 * A step-by-step tour over the real IDE: the page dims around one part, and a card says what it is
 * and what to try. The spotlight is a hole, so what's in it still works: hands-on steps wait until
 * the student has done the thing (opened the file, typed, broken and fixed a line, run it).
 */
export default function Tour({ steps, vscodeFrame, event, onVsCode, onPage, onStep, onClose }: Props): JSX.Element | null {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const card = useRef<HTMLDivElement>(null);
  const [cardSize, setCardSize] = useState({ w: 380, h: 220 });
  const step = steps[index];
  const lastEvent = useRef(event?.n ?? 0);

  // Entering a step: show its part of VS Code and of the page.
  useEffect(() => {
    if (!step) return;
    if (step.action) onVsCode(step.action, step.file);
    if (step.page) onPage(step.page);
    onStep(index, step);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per step
  }, [index]);

  // A hands-on step is done when VS Code says so.
  useEffect(() => {
    if (!event || event.n === lastEvent.current) return;
    lastEvent.current = event.n;
    if (step?.wait?.event(event.event)) setDone((d) => ({ ...d, [index]: true }));
  }, [event, step, index]);

  const measure = useCallback(() => {
    const t = step?.target;
    if (!t) return setRect(null);
    if ('page' in t) {
      const el = document.querySelector<HTMLElement>(`[data-tour="${t.page}"]`);
      const b = el?.getBoundingClientRect();
      setRect(b && b.width > 0 ? { x: b.left, y: b.top, w: b.width, h: b.height } : null);
    } else {
      const f = vscodeFrame()?.getBoundingClientRect();
      setRect(f && f.width > 0 ? vsRect(t.vscode, f) : null);
    }
  }, [step, vscodeFrame]);

  // Zones open and close and the window resizes: keep the spotlight on its part.
  useEffect(() => {
    measure();
    const t = setInterval(measure, 400);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(t);
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  useLayoutEffect(() => {
    const b = card.current?.getBoundingClientRect();
    if (b && (Math.abs(b.width - cardSize.w) > 1 || Math.abs(b.height - cardSize.h) > 1)) setCardSize({ w: b.width, h: b.height });
  });

  const finish = (finished: boolean) => {
    onVsCode('closePalette');
    onClose(finished);
  };
  const next = () => (index + 1 < steps.length ? setIndex(index + 1) : finish(true));
  const back = () => index > 0 && setIndex(index - 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!step) return null;
  const waiting = step.wait && !done[index];
  const pad = 6;
  const hole = rect && { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // The card goes on the side of the spotlight with the most room, else in the middle.
  let pos: { left: number; top: number };
  if (!hole) pos = { left: (vw - cardSize.w) / 2, top: (vh - cardSize.h) / 2 };
  else {
    const room = { right: vw - (hole.x + hole.w), left: hole.x, below: vh - (hole.y + hole.h), above: hole.y };
    const gap = 14;
    const clampX = (x: number) => Math.max(12, Math.min(vw - cardSize.w - 12, x));
    const clampY = (y: number) => Math.max(12, Math.min(vh - cardSize.h - 12, y));
    if (room.right >= cardSize.w + gap * 2) pos = { left: hole.x + hole.w + gap, top: clampY(hole.y) };
    else if (room.left >= cardSize.w + gap * 2) pos = { left: hole.x - cardSize.w - gap, top: clampY(hole.y) };
    else if (room.below >= cardSize.h + gap * 2) pos = { left: clampX(hole.x), top: hole.y + hole.h + gap };
    else if (room.above >= cardSize.h + gap * 2) pos = { left: clampX(hole.x), top: hole.y - cardSize.h - gap };
    else pos = { left: clampX(hole.x + hole.w / 2 - cardSize.w / 2), top: clampY(hole.y + hole.h / 2 - cardSize.h / 2) };
  }

  return (
    <div className={styles.tour} role="dialog" aria-modal="false" aria-labelledby="ide-tour-title">
      {hole ? (
        <>
          {/* Four panes around the hole, so what's in the spotlight can still be clicked and typed in. */}
          <div className={styles.shade} style={{ left: 0, top: 0, width: vw, height: Math.max(0, hole.y) }} />
          <div className={styles.shade} style={{ left: 0, top: hole.y + hole.h, width: vw, height: Math.max(0, vh - hole.y - hole.h) }} />
          <div className={styles.shade} style={{ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }} />
          <div className={styles.shade} style={{ left: hole.x + hole.w, top: hole.y, width: Math.max(0, vw - hole.x - hole.w), height: hole.h }} />
          <div className={clsx(styles.ring, waiting && styles.ringWaiting)} style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
        </>
      ) : (
        <div className={styles.shade} style={{ inset: 0 }} />
      )}
      <div ref={card} className={styles.card} style={pos}>
        <div className={styles.cardTop}>
          <span className={styles.count}>
            {index + 1} / {steps.length}
          </span>
          <button type="button" className={styles.close} aria-label="End the tour" title="End the tour (Esc)" onClick={() => finish(false)}>
            <i className="codicon codicon-close" />
          </button>
        </div>
        <h3 id="ide-tour-title">{step.title}</h3>
        {step.body.map((p, i) => (
          <p key={i}>{rich(p)}</p>
        ))}
        {step.wait && (
          <p className={clsx(styles.todo, !waiting && styles.todoDone)}>
            <i className={`codicon codicon-${waiting ? 'circle-large-outline' : 'pass-filled'}`} /> {waiting ? `Your turn: ${step.wait.doing}` : 'Done!'}
          </p>
        )}
        <div className={styles.progress} aria-hidden>
          <span style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
        <div className={styles.buttons}>
          <button type="button" className={styles.secondary} onClick={back} disabled={index === 0}>
            Back
          </button>
          {waiting && (
            <button type="button" className={styles.link} onClick={next}>
              Skip this one
            </button>
          )}
          <button type="button" className={styles.primary} onClick={next} disabled={waiting}>
            {index + 1 < steps.length ? 'Next' : 'Finish'}
          </button>
        </div>
      </div>
    </div>
  );
}
