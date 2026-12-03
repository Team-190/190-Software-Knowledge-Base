import CodeBlock from '@theme/CodeBlock';
import type { JSX } from 'react';
import { extractTodo } from './snippet';

/**
 * Shows where a lesson's TODO is in the student's project, from the starter view of the real file
 * (student code is always a stub here: lesson pages never show the answer).
 */
export default function Todo({ code, lesson, file }: { code: string; lesson: string; file: string }): JSX.Element {
  return (
    <CodeBlock language="java" title={`${file} (what you start with)`}>
      {extractTodo(code, lesson)}
    </CodeBlock>
  );
}
