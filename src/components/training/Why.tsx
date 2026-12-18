import type { JSX, ReactNode } from 'react';
import styles from './training.module.css';

/** The reason behind a step: one short line until a student asks for it. */
export default function Why({ children, title = 'Why?' }: { children: ReactNode; title?: string }): JSX.Element {
  return (
    <details className={styles.why}>
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}
