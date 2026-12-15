import type { JSX, ReactNode } from 'react';
import ShowInCode from './ShowInCode';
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

/** A hands-on task. With course/lesson set, links to that lesson's code in the IDE (ShowInCode). */
export default function Exercise({
  title,
  children,
  course,
  lesson,
  file,
  challenge,
}: ExerciseProps): JSX.Element {
  return (
    <section className={challenge ? styles.challenge : styles.exercise}>
      <header>
        <span>{challenge ? '🏆 Challenge' : '🛠️ Exercise'}</span>
        <strong>{title}</strong>
      </header>
      <div>{children}</div>
      {course && <ShowInCode course={course} lesson={lesson} file={file} />}
    </section>
  );
}
