import type { JSX, ReactNode } from 'react';
import styles from './training.module.css';

/** The reason behind a step: one short line until a student asks for it. */
export default function Why({ children }: { children: ReactNode }): JSX.Element {
  return (
    <details className={styles.why}>
      <summary>Why?</summary>
      <div>{children}</div>
    </details>
  );
}
