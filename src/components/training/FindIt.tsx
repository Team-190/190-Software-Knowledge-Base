import clsx from 'clsx';
import { useState, type JSX, type ReactNode } from 'react';
import { useApiDrawer } from '@site/src/components/apidocs/ApiDrawer';
import { trackInIde } from './ide/lessonBridge';
import styles from './training.module.css';

type Props = {
  /** What to find. */
  children: ReactNode;
  /** The docs page to start on, e.g. "Rotation2d". */
  start: string;
  /** Accepted answers. Compared ignoring case, spaces, `()` and anything in parentheses. */
  answers: string[];
  /** Shown after a wrong try. */
  hint?: ReactNode;
};

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[\s()`]/g, '').replace(/^.*[.#]/, '');

/**
 * A "find it in the docs" challenge: open the docs, find the member, type its name. Checked in the
 * browser only, like Quiz: practice, not a grade.
 */
export default function FindIt({ children, start, answers, hint }: Props): JSX.Element {
  const drawer = useApiDrawer();
  const [value, setValue] = useState('');
  const [result, setResult] = useState<'right' | 'wrong' | null>(null);
  const check = () => {
    const right = answers.some((a) => norm(a) === norm(value));
    setResult(right ? 'right' : 'wrong');
    trackInIde('find-it', { start, answer: value.slice(0, 200), right });
  };
  return (
    <div className={clsx(styles.findIt, result === 'right' && styles.findItRight)}>
      <div className={styles.findItHeader}>
        <strong>🔎 Find it</strong>
        <button type="button" className="button button--sm button--secondary" onClick={() => drawer?.openRef(start)}>
          Open {start.replace('#', '.')} in the docs
        </button>
      </div>
      <div>{children}</div>
      <form
        className={styles.findItForm}
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}>
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setResult(null);
          }}
          placeholder="Type the name you found"
          aria-label="Your answer"
          spellCheck={false}
        />
        <button type="submit" className="button button--sm button--primary" disabled={!value.trim()}>
          Check
        </button>
      </form>
      {result === 'right' && <p className={styles.findItFeedback}>✅ That's it.</p>}
      {result === 'wrong' && (
        <p className={styles.findItFeedback}>
          ❌ Not that one. {hint}
        </p>
      )}
    </div>
  );
}
