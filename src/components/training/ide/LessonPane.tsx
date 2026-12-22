import { useEffect, useRef, type JSX } from 'react';
import { paneName, type IdeMessage, type LessonCheckResult, type PaneMessage } from './lessonBridge';
import styles from './ide.module.css';

type Props = {
  course: string;
  /** The page to start on (a site path, maybe with a #heading). */
  start: string;
  /** Set to send the pane to another page; `n` makes repeated requests for one page count. */
  go?: { to: string; n: number };
  title?: string;
  onMessage: (msg: PaneMessage) => void;
  /** Each page the pane loads (same site: its document is reachable), for the activity tracker. */
  onFrameLoad?: (win: Window) => void;
  /** Check my lesson, asked by the page (its CheckLesson button). */
  onCheck?: (lesson: string) => Promise<LessonCheckResult>;
  /** The lessons whose check passed: the page shows a ✓. */
  passed?: string[];
  onClose: () => void;
};

const scrollKey = (path: string) => `frc190.lesson.scroll.${path}`;

/**
 * The lesson beside the code: the real docs page in an iframe (same site), without the site's
 * navigation. Any knowledge base page works, with back and forward, and each page keeps its place.
 */
export default function LessonPane({ course, start, go, title, onMessage, onFrameLoad, onCheck, passed, onClose }: Props): JSX.Element {
  const frame = useRef<HTMLIFrameElement>(null);
  const startRef = useRef(start);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onCheckRef = useRef(onCheck);
  onCheckRef.current = onCheck;
  const passedRef = useRef(passed);
  passedRef.current = passed;
  const tellPage = (msg: IdeMessage) => frame.current?.contentWindow?.postMessage(msg, window.location.origin);

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== window.location.origin) return;
      const msg = e.data as PaneMessage;
      if (!msg || typeof msg !== 'object' || typeof msg.frc190 !== 'string') return;
      if (msg.frc190 === 'check') {
        const check = onCheckRef.current;
        if (!check) return tellPage({ frc190: 'checkResult', lesson: msg.lesson, error: 'Checking needs the training server.' });
        check(msg.lesson).then(
          (result) => tellPage({ frc190: 'checkResult', lesson: msg.lesson, result }),
          (err: Error) => tellPage({ frc190: 'checkResult', lesson: msg.lesson, error: `Couldn't check the lesson: ${err.message}` }),
        );
        return;
      }
      if (msg.frc190 === 'page') tellPage({ frc190: 'progress', passed: passedRef.current ?? [] });
      onMessageRef.current(msg);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (passed) tellPage({ frc190: 'progress', passed });
  }, [passed]);

  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!go || !win) return;
    const to = new URL(go.to, window.location.origin);
    if (win.location.pathname !== to.pathname) win.location.assign(to.href);
  }, [go]);

  /** A reload keeps the student's place on the page (unless they came for a certain heading). */
  const onLoad = () => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    onFrameLoad?.(win);
    const place = Number(window.sessionStorage.getItem(scrollKey(win.location.pathname)));
    if (win.location.hash) {
      // The site scrolls to a heading as it starts, before code blocks and fonts settle: do it again after.
      const id = decodeURIComponent(win.location.hash.slice(1));
      setTimeout(() => win.document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }), 250);
    } else if (place) win.scrollTo({ top: place });
    win.addEventListener('scroll', () => window.sessionStorage.setItem(scrollKey(win.location.pathname), String(Math.round(win.scrollY))), { passive: true });
  };

  const history = (n: number) => frame.current?.contentWindow?.history.go(n);

  return (
    <>
      <div className={styles.tabBar}>
        <div className={styles.tabScroll}>
          <div className={`${styles.tab} ${styles.tabActive}`}>
            <span className={styles.tabLabel}>
              <i className="codicon codicon-mortar-board" />
              <span className={styles.lessonTitle}>{title ?? 'Lesson'}</span>
            </span>
            <button type="button" className={styles.tabClose} aria-label="Hide the lesson" title="Hide the lesson" onClick={onClose}>
              <i className="codicon codicon-close" />
            </button>
          </div>
        </div>
        <div className={styles.tabActions}>
          <button type="button" title="Back" aria-label="Back" onClick={() => history(-1)}>
            <i className="codicon codicon-arrow-left" />
          </button>
          <button type="button" title="Forward" aria-label="Forward" onClick={() => history(1)}>
            <i className="codicon codicon-arrow-right" />
          </button>
        </div>
      </div>
      <div className={styles.toolBody}>
        <iframe ref={frame} className={styles.lessonFrame} name={paneName(course)} src={startRef.current} title="Lesson" onLoad={onLoad} allow="clipboard-write" />
      </div>
    </>
  );
}
