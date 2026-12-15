import type { JSX, ReactNode } from 'react';
import RobotMap from './RobotMap';
import styles from './training.module.css';

type LessonHeaderProps = {
  course: string;
  number: number;
  total: number;
  /** Rough time to finish, e.g. "45 min". */
  time?: string;
  objectives: string[];
  /** What students need first. Plain text or links. */
  prerequisites?: ReactNode[];
  /** What they need on the table: XRP, USB cable, ... */
  equipment?: string[];
  /** The part of the robot this lesson is about: lights it up in a small drawing. */
  unit?: string;
};

export default function LessonHeader({
  course,
  number,
  total,
  time,
  objectives,
  prerequisites,
  equipment,
  unit,
}: LessonHeaderProps): JSX.Element {
  return (
    <div className={styles.lessonHeader}>
      {unit && <RobotMap unit={unit} />}
      <div className={styles.lessonMeta}>
        <span className={styles.badge}>
          {course} · Lesson {number} of {total}
        </span>
        {time && <span className={styles.metaItem}>⏱ {time}</span>}
      </div>
      <div className={styles.lessonColumns}>
        <div>
          <h4>By the end of this lesson you can</h4>
          <ul>
            {objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
        {(prerequisites?.length || equipment?.length) && (
          <div>
            {prerequisites?.length ? (
              <>
                <h4>Before you start</h4>
                <ul>
                  {prerequisites.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </>
            ) : null}
            {equipment?.length ? (
              <>
                <h4>You will need</h4>
                <ul>
                  {equipment.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
