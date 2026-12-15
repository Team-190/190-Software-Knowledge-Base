import CodeBlock from '@theme/CodeBlock';
import type { JSX } from 'react';
import { tellIde, usePaneCourse } from './ide/lessonBridge';
import { extractTodo } from './snippet';
import styles from './training.module.css';

/** `file` is shown short; the student's project has it under here. */
const ROOT = 'src/main/java/first/robot/';

/**
 * Shows where a lesson's TODO is in the student's project, from the starter view of the real file
 * (student code is always a stub here: lesson pages never show the answer).
 */
export default function Todo({ code, lesson, file }: { code: string; lesson: string; file: string }): JSX.Element {
  const pane = usePaneCourse();
  return (
    <>
      <CodeBlock language="java" title={`${file} (what you start with)`}>
        {extractTodo(code, lesson)}
      </CodeBlock>
      {pane && (
        <button type="button" className={`button button--secondary button--sm ${styles.showTodo}`} onClick={() => tellIde({ frc190: 'show', lesson, file: ROOT + file })}>
          Show in my code
        </button>
      )}
    </>
  );
}
