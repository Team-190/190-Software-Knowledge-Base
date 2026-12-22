import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import { ago, minutes, type MentorApi, type Overview } from './api';
import { useLive } from './Mentor';
import styles from './mentor.module.css';

/** A bar for lessons passed out of the course's total, with the numbers beside it (never color alone). */
export function ProgressBar({ passed, total, label }: { passed: number; total: number; label?: string }): JSX.Element {
  const pct = total ? Math.round((passed / total) * 100) : 0;
  return (
    <span className={styles.progress} title={`${passed} of ${total} lessons passed (${pct}%)`}>
      {label && <span className={styles.progressLabel}>{label}</span>}
      <span className={styles.progressTrack} aria-hidden>
        <span className={styles.progressFill} style={{ width: `${pct}%` }} />
      </span>
      <span className={styles.progressNum}>
        {passed}/{total}
      </span>
    </span>
  );
}

/**
 * Every student, most recently active first: who's on now, where they are, how far they've got,
 * how much they've worked, and who may need help. Refreshes as events arrive.
 */
export default function OverviewView({ mentor, onStudent }: { mentor: MentorApi; onStudent: (login: string) => void }): JSX.Element {
  const [data, setData] = useState<Overview>();
  const [error, setError] = useState<string>();
  const [query, setQuery] = useState('');
  const [course, setCourse] = useState('');
  const [onlyOn, setOnlyOn] = useState(false);
  const [showMentors, setShowMentors] = useState(false);
  const [, setTick] = useState(0);

  const load = useCallback(() => {
    mentor.overview().then(setData, (e: Error) => setError(e.message));
  }, [mentor]);
  useEffect(load, [load]);
  // Live: reload a few seconds after events arrive (batched), and keep "x min ago" fresh.
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  const live = useLive(mentor, undefined, (e) => {
    if (e.event.type === 'active' || e.event.type === 'click') return;
    clearTimeout(pending.current);
    pending.current = setTimeout(load, 4000);
  });
  useEffect(() => {
    const t = setInterval(() => {
      setTick((n) => n + 1);
      load();
    }, 60_000);
    return () => clearInterval(t);
  }, [load]);

  if (error) return <p className={styles.bad}>Couldn't load the students: {error}</p>;
  if (!data) return <p className={styles.muted}>Loading…</p>;

  const title = (id: string) => data.projects.find((p) => p.id === id)?.title ?? id;
  const q = query.trim().toLowerCase();
  const rows = data.students.filter(
    (s) =>
      (showMentors || !s.mentor) &&
      (!onlyOn || s.on) &&
      (!course || s.courses.some((c) => c.id === course) || s.current?.project === course) &&
      (!q || s.login.includes(q) || (s.name ?? '').toLowerCase().includes(q)),
  );
  const students = data.students.filter((s) => !s.mentor);
  const onNow = students.filter((s) => s.on).length;
  const stuck = students.filter((s) => s.stuck.length).length;
  const activeToday = students.filter((s) => s.activeMinutesToday > 0).length;

  return (
    <>
      <div className={styles.tiles}>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{onNow}</span>
          <span className={styles.tileLabel}>on now</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{activeToday}</span>
          <span className={styles.tileLabel}>active today</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{students.length}</span>
          <span className={styles.tileLabel}>students</span>
        </div>
        <div className={clsx(styles.tile, stuck && styles.tileWarn)}>
          <span className={styles.tileNum}>
            {stuck > 0 && <i className="codicon codicon-warning" />} {stuck}
          </span>
          <span className={styles.tileLabel}>may need help</span>
        </div>
      </div>

      <div className={styles.filters}>
        <input type="search" placeholder="Search by name or login" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search students" />
        <select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Course">
          <option value="">All courses</option>
          {data.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={onlyOn} onChange={(e) => setOnlyOn(e.target.checked)} /> On now
        </label>
        <label>
          <input type="checkbox" checked={showMentors} onChange={(e) => setShowMentors(e.target.checked)} /> Show mentors
        </label>
        <span className={styles.liveDot} title={live ? 'Updating live' : 'Not live (reconnecting)'}>
          <span className={clsx(styles.dot, live ? styles.dotOn : styles.dotOff)} /> {live ? 'Live' : 'Offline'}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className={styles.muted}>{data.students.length ? 'No one matches.' : 'No student has used the IDE yet.'}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Student</th>
                <th>Working on</th>
                <th>Progress</th>
                <th>Active today / week</th>
                <th>Builds failed</th>
                <th>Checks failed</th>
                <th>Last active</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const cur = s.current;
                const lesson = cur?.lesson ? s.courses.find((c) => c.id === cur.project) && cur.lesson : undefined;
                return (
                  <tr key={s.login} className={styles.rowLink} onClick={() => onStudent(s.login)}>
                    <td>
                      <span className={clsx(styles.dot, s.on ? styles.dotOn : styles.dotOff)} title={s.on ? 'On now' : 'Not on'} />{' '}
                      <button type="button" className={styles.linkish} onClick={() => onStudent(s.login)}>
                        {s.name ?? s.login}
                      </button>
                      <div className={styles.muted}>
                        {s.login}
                        {s.mentor && ' · mentor'}
                      </div>
                      {s.stuck.map((st, i) => (
                        <div key={i} className={styles.stuck}>
                          <i className="codicon codicon-warning" /> {st.reason}
                        </div>
                      ))}
                    </td>
                    <td>
                      {cur ? (
                        <>
                          {title(cur.project)}
                          {lesson && <div className={styles.muted}>{lesson}</div>}
                        </>
                      ) : (
                        <span className={styles.muted}>nothing yet</span>
                      )}
                    </td>
                    <td>
                      {s.courses.length ? (
                        s.courses.map((c) => <ProgressBar key={c.id} passed={c.passed} total={c.total} label={c.title} />)
                      ) : (
                        <span className={styles.muted}>no course started</span>
                      )}
                    </td>
                    <td className={styles.num}>
                      {minutes(s.activeMinutesToday)} / {minutes(s.activeMinutesWeek)}
                    </td>
                    <td className={styles.num}>
                      {s.builds.failed} of {s.builds.total}
                    </td>
                    <td className={styles.num}>
                      {s.checks.failed} of {s.checks.total}
                    </td>
                    <td className={styles.num} title={s.lastActive ? new Date(s.lastActive).toLocaleString() : undefined}>
                      {ago(s.lastActive)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
