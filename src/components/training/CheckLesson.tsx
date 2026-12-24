import { useCallback, useState, type JSX } from 'react';
import { tellIde, useIdeMessages, usePaneCourse, useRelatedCourse, type IdeMessage, type LessonCheckResult } from './ide/lessonBridge';
import styles from './CheckLesson.module.css';

type Props = { course: string; lesson: string };

/**
 * Check my lesson, at the end of a lesson that has tests. Inside the IDE's lesson pane it runs this
 * lesson's JUnit tests on the student's own code (the IDE asks the training server) and lists each
 * check, passed or not, with the reason. On the normal site it says where to find it.
 */
export default function CheckLesson({ course, lesson }: Props): JSX.Element | null {
  const pane = usePaneCourse();
  const related = useRelatedCourse();
  const [state, setState] = useState<{ running?: boolean; result?: LessonCheckResult; error?: string }>({});
  const [passed, setPassed] = useState(false);

  useIdeMessages(
    useCallback(
      (msg: IdeMessage) => {
        if (msg.frc190 === 'progress') setPassed(msg.passed.includes(lesson));
        else if (msg.frc190 === 'checkResult' && msg.lesson === lesson) setState({ result: msg.result, error: msg.error });
      },
      [lesson],
    ),
  );

  if (related) return null;
  if (pane !== course) {
    return (
      <p className={styles.note}>
        <strong>Check my lesson</strong> runs this lesson's tests on your code. It's in the IDE, at the
        end of this lesson.
      </p>
    );
  }

  const r = state.result;
  const failed = r?.tests.filter((t) => !t.ok).length ?? 0;
  return (
    <div className={styles.box}>
      <button
        type="button"
        className="button button--primary button--sm"
        disabled={state.running}
        onClick={() => {
          setState({ running: true });
          tellIde({ frc190: 'check', lesson });
        }}>
        {state.running ? 'Checking…' : 'Check my lesson'}
      </button>
      {passed && !state.running && <span className={styles.passed}>✓ Passed before</span>}
      {state.error && <p className={styles.bad}>{state.error}</p>}
      {r && !r.ran && <p className={styles.bad}>Your code didn't compile, so nothing could be checked. The red squiggles in the editor show where.</p>}
      {r?.ran && !r.tests.length && <p>This lesson has no checks yet.</p>}
      {r?.ran && r.tests.length > 0 && (
        <>
          <p className={r.ok ? styles.good : styles.bad}>{r.ok ? `All ${r.tests.length} checks pass.` : `${failed} of ${r.tests.length} checks don't pass yet.`}</p>
          <ul className={styles.list}>
            {r.tests.map((t) => (
              <li key={t.name} className={t.ok ? styles.ok : styles.fail}>
                <span aria-label={t.ok ? 'passes' : "doesn't pass"}>{t.ok ? '✓' : '✗'}</span> {t.name}
                {!t.ok && t.message && <div className={styles.why}>{t.message}</div>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
