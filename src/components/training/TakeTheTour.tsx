import Link from '@docusaurus/Link';
import type { JSX } from 'react';
import { tellIde, usePaneCourse } from './ide/lessonBridge';

/**
 * Starts the IDE tour (src/components/training/ide/Tour.tsx). Inside the IDE it starts right there;
 * on the site it opens the IDE for this course with the tour running. Without a course (a page
 * outside any track), the IDE picks the project: the student's last one, else Plain Java.
 */
export default function TakeTheTour({ course, lesson }: { course?: string; lesson?: string }): JSX.Element {
  const pane = usePaneCourse();
  if (pane) {
    return (
      <button type="button" className="button button--primary" onClick={() => tellIde({ frc190: 'tour' })}>
        🧭 Start the IDE tour
      </button>
    );
  }
  return (
    <Link className="button button--primary" to={`/ide?${new URLSearchParams({ ...(course && { course }), ...(lesson && { lesson }), tour: '1' })}`}>
      🧭 Open the IDE and start the tour
    </Link>
  );
}
