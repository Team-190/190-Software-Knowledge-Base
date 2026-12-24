import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type { JSX } from 'react';
import { tellIde, trackInIde, usePaneCourse } from './ide/lessonBridge';
import styles from './training.module.css';

/** One link: a page on this site (a path, maybe with a #heading), what it is, and why it's here. */
export type SeeAlsoLink = { to: string; title: string; why: string };

/**
 * The same idea somewhere else: a Java page, an earlier lesson, another robot. At most three, each
 * with a reason. In the IDE's lesson pane a link opens in the Related tab beside the lesson (so the
 * student's place stays put); anywhere else it's a normal link.
 */
export default function SeeAlso({ links }: { links: SeeAlsoLink[] }): JSX.Element {
  const pane = usePaneCourse();
  const base = useBaseUrl('/');
  return (
    <aside className={styles.seeAlso} aria-label="See also">
      <strong>See also</strong>
      <ul>
        {links.map((l) => (
          <li key={l.to}>
            <Link
              to={l.to}
              onClick={(e) => {
                if (!pane || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                trackInIde('see-also', { to: l.to });
                tellIde({ frc190: 'related', path: base.replace(/\/$/, '') + l.to, from: window.location.pathname });
              }}>
              {l.title}
            </Link>
            <span>{l.why}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
