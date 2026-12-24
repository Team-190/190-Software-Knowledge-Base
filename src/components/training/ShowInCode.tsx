import Link from '@docusaurus/Link';
import type { JSX } from 'react';
import { headingInView, tellIde, usePaneCourse, useRelatedCourse } from './ide/lessonBridge';

type Props = {
  course: string;
  lesson?: string;
  /** The `TODO(<id>)` to jump to, when it isn't the lesson's own id (code shared between robots). */
  todo?: string;
  file?: string;
};

/**
 * From a lesson to the student's own code. On the site it opens the IDE with this lesson beside the
 * code, at the same spot on the page. Inside the IDE's lesson pane it jumps to the TODO in the
 * editor next to it.
 */
export default function ShowInCode({ course, lesson, todo, file }: Props): JSX.Element | null {
  const pane = usePaneCourse();
  // The IDE's Related tab is for reading another lesson: nothing there acts on the student's code.
  if (useRelatedCourse()) return null;
  if (pane === course && file) {
    return (
      <button type="button" className="button button--primary button--sm" onClick={() => tellIde({ frc190: 'show', lesson: todo ?? lesson, file })}>
        Show in my code
      </button>
    );
  }
  const params = new URLSearchParams({ course });
  if (lesson) params.set('lesson', lesson);
  if (file) params.set('file', file);
  return (
    <Link
      className="button button--primary button--sm"
      to={`/ide?${params}`}
      // Another project's lesson inside the pane: leave the pane, not a tiny IDE inside it.
      target={pane ? '_top' : undefined}
      onClick={(e) => {
        const at = headingInView();
        if (!at || pane) return;
        params.set('at', at);
        e.currentTarget.setAttribute('href', `/ide?${params}`);
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        window.location.assign(`/ide?${params}`);
      }}>
      Open in the IDE
    </Link>
  );
}
