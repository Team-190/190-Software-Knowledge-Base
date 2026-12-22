import { useEffect, useState, type JSX } from 'react';
import type { LessonAcross, MentorApi, Overview } from './api';
import { minutes } from './api';
import styles from './mentor.module.css';

/**
 * Where students get stuck, lesson by lesson in one course: how many started and passed it, the
 * median time on it, failed checks, hints opened, wrong quiz answers, and the most common compile
 * errors and failing checks. Mentors aren't counted.
 */
export default function Lessons({ mentor, course, onCourse, onStudent }: { mentor: MentorApi; course?: string; onCourse: (id: string) => void; onStudent: (login: string) => void }): JSX.Element {
  const [courses, setCourses] = useState<Overview['courses']>();
  const [data, setData] = useState<{ lessons: LessonAcross[] }>();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState<string>();

  useEffect(() => {
    mentor.overview().then((o) => setCourses(o.courses), (e: Error) => setError(e.message));
  }, [mentor]);
  const id = course ?? courses?.[0]?.id;
  useEffect(() => {
    if (!id) return;
    setData(undefined);
    mentor.lessons(id).then(setData, (e: Error) => setError(e.message));
  }, [mentor, id]);

  if (error) return <p className={styles.bad}>Couldn't load the lessons: {error}</p>;
  if (!courses) return <p className={styles.muted}>Loading…</p>;
  const most = Math.max(1, ...(data?.lessons.map((l) => l.medianMinutes) ?? [1]));
  let unit: string | undefined;

  return (
    <>
      <div className={styles.filters}>
        <select value={id} onChange={(e) => onCourse(e.target.value)} aria-label="Course">
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <span className={styles.muted}>Click a lesson for its common errors and failing checks.</span>
      </div>
      {!data ? (
        <p className={styles.muted}>Loading…</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Lesson</th>
                <th>Started</th>
                <th>Passed</th>
                <th>Median time</th>
                <th>Failed checks</th>
                <th>Hints opened</th>
                <th>Wrong quiz answers</th>
                <th>On it now</th>
              </tr>
            </thead>
            <tbody>
              {data.lessons.map((l) => {
                const header = l.unit && l.unit !== unit ? l.unit : undefined;
                unit = l.unit;
                return [
                  header && (
                    <tr key={`u-${l.id}`} className={styles.unitRow}>
                      <td colSpan={8}>{header}</td>
                    </tr>
                  ),
                  <tr key={l.id} className={styles.rowLink} onClick={() => setOpen(open === l.id ? undefined : l.id)}>
                    <td>
                      <i className={`codicon codicon-chevron-${open === l.id ? 'down' : 'right'}`} /> {l.title}
                    </td>
                    <td className={styles.num}>{l.started}</td>
                    <td className={styles.num}>{l.passed}</td>
                    <td className={styles.num}>
                      <span className={styles.barCell} title={`median ${minutes(l.medianMinutes)}`}>
                        <span className={styles.barMark} style={{ width: `${(l.medianMinutes / most) * 100}%` }} />
                      </span>
                      {minutes(l.medianMinutes)}
                    </td>
                    <td className={styles.num}>{l.failedChecks}</td>
                    <td className={styles.num}>{l.hints}</td>
                    <td className={styles.num}>{l.quizWrong}</td>
                    <td>
                      {l.current.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={styles.chip}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStudent(s);
                          }}>
                          {s}
                        </button>
                      ))}
                    </td>
                  </tr>,
                  open === l.id && (
                    <tr key={`d-${l.id}`}>
                      <td colSpan={8} className={styles.detailCell}>
                        <div className={styles.twoCol}>
                          <div>
                            <h4>Most common compile errors</h4>
                            {l.topErrors.length ? (
                              <ul>
                                {l.topErrors.map((e) => (
                                  <li key={e.message}>
                                    <code>{e.message}</code> × {e.count}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className={styles.muted}>None.</p>
                            )}
                          </div>
                          <div>
                            <h4>Checks that fail most</h4>
                            {l.topFailingTests.length ? (
                              <ul>
                                {l.topFailingTests.map((t) => (
                                  <li key={t.name}>
                                    {t.name} × {t.count}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className={styles.muted}>None.</p>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
