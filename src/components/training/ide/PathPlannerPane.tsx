import { useEffect, useRef, type JSX } from 'react';
import type { Api, TreeEntry } from './api';
import styles from './ide.module.css';

/** What PathPlanner may change in the student's project: its own folder, nothing else. */
const WRITABLE = 'src/main/deploy/pathplanner/';
/** What it reads: its folder, plus Choreo trajectories it can show. */
const READABLE = ['src/main/deploy/pathplanner/', 'src/main/deploy/choreo/'];

/**
 * The browser build of PathPlanner (platform/pathplanner-web) in an iframe. It has no file system
 * or login of its own: this pane posts it the project's PathPlanner files, and saves what it posts
 * back through the workspace API (so autosave, git and the read-only rules apply as for the editor).
 */
export default function PathPlannerPane({
  url,
  api,
  course,
  tree,
  onSaved,
}: {
  url: string;
  api: Api;
  course: string;
  tree: TreeEntry[];
  /** A file was written or deleted (the IDE refreshes its tree and open tabs). */
  onSaved: (path: string, content: string | null) => void;
}): JSX.Element {
  const frame = useRef<HTMLIFrameElement>(null);
  const treeRef = useRef(tree);
  treeRef.current = tree;
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  useEffect(() => {
    const origin = new URL(url, window.location.href).origin;
    const onMessage = async (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== origin) return;
      const msg = e.data as { type?: string; path?: string; content?: string };
      if (msg.type === 'pathplanner-ready') {
        const paths = treeRef.current.map((t) => t.path).filter((p) => READABLE.some((r) => p.startsWith(r)));
        const files: Record<string, string> = {};
        await Promise.all(
          paths.map(async (p) => {
            files[p] = (await api.read(course, p)).content;
          }),
        );
        frame.current?.contentWindow?.postMessage({ type: 'init', files }, origin);
      } else if ((msg.type === 'write' || msg.type === 'delete') && msg.path?.startsWith(WRITABLE) && !msg.path.includes('..')) {
        if (msg.type === 'write' && typeof msg.content === 'string') {
          await api.write(course, msg.path, msg.content);
          onSavedRef.current(msg.path, msg.content);
        } else if (msg.type === 'delete') {
          await api.remove(course, msg.path);
          onSavedRef.current(msg.path, null);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [api, course, url]);

  return <iframe ref={frame} className={styles.toolFrame} src={url} title="PathPlanner" />;
}
