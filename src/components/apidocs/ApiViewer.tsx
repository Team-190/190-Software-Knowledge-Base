import { useCallback, useEffect, useRef, type JSX } from 'react';
import styles from './apidocs.module.css';

/** A place on a javadoc page (see training/templates/shared/apidocs/bridge.js), plus what to say about it. */
export type TourStep = {
  /** title, declaration, inheritance, description, nested, fields, constructors, methods,
   *  inherited, details, search, member:<anchor>, or link:<path> (the link to that page) */
  region: string;
  say: string;
  /** Something to click: it pulses until it's clicked. */
  act?: boolean;
};

type Props = {
  /** A /apidocs/... page, optionally with #anchor. */
  url: string;
  /** Tour mode: a box and a labelled arrow, one step at a time. Keep the array the same between renders. */
  tour?: TourStep[];
  step?: number;
  /** Called when the student follows a link inside the docs. */
  onNavigate?: (url: string) => void;
  className?: string;
  title?: string;
};

/**
 * The javadoc page in a same-origin iframe. Talks to the page's bridge script to highlight the
 * anchor in the URL, or to show one tour step.
 */
export default function ApiViewer({ url, tour, step = 0, onNavigate, className, title }: Props): JSX.Element {
  const frame = useRef<HTMLIFrameElement>(null);
  const hash = url.includes('#') ? decodeURIComponent(url.slice(url.indexOf('#') + 1)) : '';

  // Same page, new anchor: no reload, just move the highlight.
  const src = useRef(url);
  if (src.current.split('#')[0] !== url.split('#')[0]) src.current = url;

  const post = useCallback(() => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    const msg = tour?.length ? { type: 'frc190:tour', steps: tour, active: step } : { type: 'frc190:highlight', anchor: hash };
    win.postMessage(msg, window.location.origin);
  }, [tour, step, hash]);

  useEffect(post, [post]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin || ev.source !== frame.current?.contentWindow) return;
      if (ev.data?.type === 'frc190:ready') {
        post();
        const here = new URL(String(ev.data.href));
        const path = here.pathname + here.hash;
        if (path.split('#')[0] !== url.split('#')[0]) {
          src.current = path; // the iframe is already there: don't reload it when the parent follows
          onNavigate?.(path);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [post, onNavigate, url]);

  return <iframe ref={frame} className={className ?? styles.viewer} src={src.current} title={title ?? 'API documentation'} onLoad={post} />;
}
