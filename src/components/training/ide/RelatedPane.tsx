import { useEffect, useRef, useState, type JSX } from 'react';
import { relatedName, type PaneMessage } from './lessonBridge';
import styles from './ide.module.css';

type Props = {
  course: string;
  /** The page a See also link asked for; `n` makes the same link clicked twice count. */
  go?: { to: string; n: number };
  /** Messages from the page (an API docs link): the same as the lesson pane's. */
  onMessage: (msg: PaneMessage) => void;
  /** Each page shown here, for the activity tracker. */
  onPage: (path: string, title: string) => void;
};

/**
 * The IDE's Related tab: a page a See also box linked to, beside the student's own lesson. The real
 * site page in an iframe, marked read-only by its window name (lessonBridge `relatedName`), so its
 * Open in the IDE, Show in my code and Check my lesson buttons stay away: they'd act on another
 * lesson. Scroll it, follow its own links, and go back.
 */
export default function RelatedPane({ course, go, onMessage, onPage }: Props): JSX.Element {
  const frame = useRef<HTMLIFrameElement>(null);
  const [title, setTitle] = useState<string>();
  const [path, setPath] = useState<string>();
  const first = useRef(go?.to);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onPageRef = useRef(onPage);
  onPageRef.current = onPage;

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== window.location.origin) return;
      const msg = e.data as PaneMessage;
      if (!msg || typeof msg !== 'object' || typeof msg.frc190 !== 'string') return;
      if (msg.frc190 === 'docs' || msg.frc190 === 'track') onMessageRef.current(msg);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!go || !win) return;
    const to = new URL(go.to, window.location.origin);
    if (win.location.pathname + win.location.hash !== to.pathname + to.hash) win.location.assign(to.href);
    else win.scrollTo({ top: 0 });
  }, [go]);

  const onLoad = () => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    // The site sets the title as it starts: read it once it has.
    setTimeout(() => {
      const t = win.document.title.split(' | ')[0];
      setTitle(t);
      setPath(win.location.pathname);
      onPageRef.current(win.location.pathname, t);
    }, 100);
  };

  const history = (n: number) => frame.current?.contentWindow?.history.go(n);

  return (
    <div className={styles.relatedPane}>
      <div className={styles.relatedBar}>
        <button type="button" title="Back" aria-label="Back" onClick={() => history(-1)}>
          <i className="codicon codicon-arrow-left" />
        </button>
        <button type="button" title="Forward" aria-label="Forward" onClick={() => history(1)}>
          <i className="codicon codicon-arrow-right" />
        </button>
        <span className={styles.relatedTitle} title={title}>
          {title ?? 'Related'}
        </span>
        {path && (
          <a href={path} target="_blank" rel="noreferrer" title="Open this page on the site, in a new tab" aria-label="Open on the site">
            <i className="codicon codicon-link-external" />
          </a>
        )}
      </div>
      <p className={styles.relatedNote}>
        <i className="codicon codicon-info" /> For reading: your own lesson and code are beside this.
      </p>
      {first.current ? (
        <iframe ref={frame} className={styles.lessonFrame} name={relatedName(course)} src={first.current} title="Related page" onLoad={onLoad} />
      ) : (
        <div className={styles.toolEmpty}>
          <i className="codicon codicon-references" />
          <p>Links in a lesson's See also box open here, beside your lesson and code.</p>
        </div>
      )}
    </div>
  );
}
