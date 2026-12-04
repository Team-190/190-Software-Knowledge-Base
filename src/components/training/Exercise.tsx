import Link from '@docusaurus/Link';
import type { JSX, ReactNode } from 'react';
import styles from './training.module.css';

type ExerciseProps = {
  title: string;
  children: ReactNode;
  /** Course id from training/<course>/course.json, e.g. "xrp". Enables the "Open in IDE" button. */
  course?: string;
  /** Lesson id from course.json, e.g. "05-data-data-everywhere". */
  lesson?: string;
  /** File to open first, relative to the project root. */
  file?: string;
  /** Mark stretch goals so students know they are optional. */
  challenge?: boolean;
};

/** A hands-on task. With course/lesson set, links into the built-in IDE at that lesson's code. */
export default function Exercise({
  title,
  children,
  course,
  lesson,
  file,
  challenge,
}: ExerciseProps): JSX.Element {
  const params = new URLSearchParams();
  if (course) params.set('course', course);
  if (lesson) params.set('lesson', lesson);
  if (file) params.set('file', file);
  return (
    <section className={challenge ? styles.challenge : styles.exercise}>
      <header>
        <span>{challenge ? '🏆 Challenge' : '🛠️ Exercise'}</span>
        <strong>{title}</strong>
      </header>
      <div>{children}</div>
      {course && (
        <Link className="button button--primary button--sm" to={`/ide?${params.toString()}`}>
          Open in the IDE
        </Link>
      )}
    </section>
  );
}
