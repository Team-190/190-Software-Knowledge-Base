import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useState, type JSX } from 'react';
import { ago, dateTime, minutes, time, type ActivityEvent, type MentorApi, type Snapshot, type StudentDetail } from './api';
import { diffLines } from './diff';
import { describe, EVENT_GROUPS } from './events';
import Heatmap from './Heatmap';
import { useLive } from './Mentor';
import { ProgressBar } from './Overview';
import styles from './mentor.module.css';

const TABS = [
  { id: 'lessons', label: 'Lessons', icon: 'mortar-board' },
  { id: 'timeline', label: 'Everything they did', icon: 'history' },
  { id: 'files', label: 'Typing replay', icon: 'file-code' },
  { id: 'log', label: 'Server log', icon: 'output' },
] as const;

/** One student: numbers, when they work, every lesson, every event, and their files as they typed them. */
export default function Student({ mentor, login, tab, onTab }: { mentor: MentorApi; login: string; tab?: string; onTab: (tab: string) => void }): JSX.Element {
  const [data, setData] = useState<StudentDetail>();
  const [error, setError] = useState<string>();
  const [liveEvents, setLiveEvents] = useState<ActivityEvent[]>([]);
  const load = useCallback(() => mentor.student(login).then(setData, (e: Error) => setError(e.message)), [mentor, login]);
  useEffect(() => void load(), [load]);
  const live = useLive(mentor, login, (e) => {
    setLiveEvents((l) => [e.event, ...l].slice(0, 500));
    if (['check', 'build', 'signed-in', 'session', 'sim-start'].includes(e.event.type)) void load();
  });
  const current = TABS.find((t) => t.id === tab)?.id ?? 'lessons';

  if (error) return <p className={styles.bad}>Couldn't load {login}: {error}</p>;
  if (!data) return <p className={styles.muted}>Loading…</p>;

  return (
    <>
      <div className={styles.studentHead}>
        <div>
          <h2>
            <span className={clsx(styles.dot, data.on ? styles.dotOn : styles.dotOff)} /> {data.name ?? login}
          </h2>
          <p className={styles.muted}>
            {login}
            {data.mentor && ' · mentor'} · {data.on ? `on now${data.presence?.ip ? ` from ${data.presence.ip}` : ''}` : `last active ${ago(data.lastActive)}`}
            {data.firstSeen && ` · first seen ${dateTime(data.firstSeen)}`} · {data.eventCount.toLocaleString()} events
          </p>
          <p>
            {data.repos.map((r) => (
              <a key={r.url} className={styles.chip} href={r.url} target="_blank" rel="noreferrer">
                <i className="codicon codicon-github" /> {r.course}
                {r.pushedAt && <span className={styles.muted}> · pushed {ago(r.pushedAt)}</span>}
              </a>
            ))}
          </p>
        </div>
        <span className={styles.liveDot}>
          <span className={clsx(styles.dot, live ? styles.dotOn : styles.dotOff)} /> {live ? 'Live' : 'Offline'}
        </span>
      </div>

      {data.stuck.map((s, i) => (
        <div key={i} className={styles.alert} role="status">
          <i className="codicon codicon-warning" /> <strong>May need help:</strong> {s.reason} ({s.project})
        </div>
      ))}

      <div className={styles.tiles}>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{minutes(data.activeMinutesToday)}</span>
          <span className={styles.tileLabel}>active today</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{minutes(data.activeMinutesWeek)}</span>
          <span className={styles.tileLabel}>this week</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{minutes(data.activeMinutesTotal)}</span>
          <span className={styles.tileLabel}>in all</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>
            {data.builds.failed}/{data.builds.total}
          </span>
          <span className={styles.tileLabel}>builds failed</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>
            {data.checks.failed}/{data.checks.total}
          </span>
          <span className={styles.tileLabel}>checks failed</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileNum}>{data.sims}</span>
          <span className={styles.tileLabel}>simulations</span>
        </div>
      </div>

      <Heatmap grid={data.grid} />

      {data.recentErrors.length > 0 && (
        <div className={styles.section}>
          <h3>Latest compile errors</h3>
          <ul className={styles.errorList}>
            {data.recentErrors.map((e, i) => (
              <li key={i}>
                <span className={styles.muted}>{ago(e.t)}</span>{' '}
                <code>
                  {e.file}:{e.line}
                </code>{' '}
                {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={current === t.id} className={clsx(styles.tab, current === t.id && styles.tabOn)} onClick={() => onTab(t.id)}>
            <i className={`codicon codicon-${t.icon}`} /> {t.label}
          </button>
        ))}
      </div>
      {current === 'lessons' && <LessonsTab data={data} />}
      {current === 'timeline' && <Timeline mentor={mentor} login={login} live={liveEvents} />}
      {current === 'files' && <Files mentor={mentor} login={login} projects={data.snapshotProjects} />}
      {current === 'log' && <ServerLog mentor={mentor} login={login} />}
      <RecordedData mentor={mentor} login={login} onDeleted={() => void load()} />
    </>
  );
}

/** A copy of what's recorded about this student, or deleting it (for a student who leaves, or a parent who asks). */
function RecordedData({ mentor, login, onDeleted }: { mentor: MentorApi; login: string; onDeleted: () => void }): JSX.Element {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const remove = () => {
    setBusy(true);
    setMessage(undefined);
    mentor
      .forget(login, typed)
      .then(
        () => {
          setTyped('');
          setMessage({ ok: true, text: 'Deleted.' });
          onDeleted();
        },
        (e: Error) => setMessage({ ok: false, text: `Couldn't delete it: ${e.message}` }),
      )
      .finally(() => setBusy(false));
  };
  return (
    <details className={styles.section}>
      <summary>Recorded data</summary>
      <p>
        <a className={styles.smallButton} href={mentor.exportUrl(login)} download>
          <i className="codicon codicon-cloud-download" /> Download everything recorded
        </a>
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          remove();
        }}>
        <p>
          <label>
            To delete it for good, type <strong>{login}</strong>:{' '}
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>{' '}
          <button type="submit" className={styles.smallButton} disabled={busy || typed.trim().toLowerCase() !== login.toLowerCase()}>
            {busy ? 'Deleting…' : 'Delete recorded activity'}
          </button>
        </p>
        <p className={styles.muted}>Deletes their activity, typing replay and server log. Their code and lesson progress stay in their GitHub repo. If they use the IDE again, recording starts again.</p>
      </form>
      {message && (
        <p role="status" className={message.ok ? undefined : styles.bad}>
          {message.text}
        </p>
      )}
    </details>
  );
}

function LessonsTab({ data }: { data: StudentDetail }): JSX.Element {
  const [open, setOpen] = useState<string>();
  if (!data.courses.length) return <p className={styles.muted}>No training course started yet.</p>;
  return (
    <>
      {data.courses.map((c) => {
        let unit: string | undefined;
        return (
          <div key={c.id} className={styles.section}>
            <div className={styles.sectionHead}>
              <h3>{c.title}</h3>
              <ProgressBar passed={c.passed} total={c.total} />
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Lesson</th>
                    <th>Passed</th>
                    <th>Time on it</th>
                    <th>Checks failed</th>
                    <th>Builds failed</th>
                    <th>Hints</th>
                    <th>Quiz right / wrong</th>
                    <th>Last there</th>
                  </tr>
                </thead>
                <tbody>
                  {(c.lessons ?? []).map((l) => {
                    const header = l.unit && l.unit !== unit ? l.unit : undefined;
                    unit = l.unit;
                    const started = l.firstSeen || l.passedAt;
                    const key = `${c.id}/${l.id}`;
                    return [
                      header && (
                        <tr key={`u-${key}`} className={styles.unitRow}>
                          <td colSpan={8}>{header}</td>
                        </tr>
                      ),
                      <tr key={key} className={clsx(styles.rowLink, !started && styles.notStarted)} onClick={() => setOpen(open === key ? undefined : key)}>
                        <td>{l.title}</td>
                        <td>
                          {l.passedAt ? (
                            <span className={styles.good}>
                              <i className="codicon codicon-pass-filled" /> {dateTime(l.passedAt)}
                            </span>
                          ) : started ? (
                            <span className={styles.muted}>not yet</span>
                          ) : (
                            <span className={styles.muted}>not started</span>
                          )}
                        </td>
                        <td className={styles.num}>{l.activeMinutes ? minutes(l.activeMinutes) : ''}</td>
                        <td className={styles.num}>{l.checks ? `${l.failedChecks} of ${l.checks}` : ''}</td>
                        <td className={styles.num}>{l.builds ? `${l.failedBuilds} of ${l.builds}` : ''}</td>
                        <td className={styles.num}>{l.hints || ''}</td>
                        <td className={styles.num}>{l.quizRight || l.quizWrong ? `${l.quizRight} / ${l.quizWrong}` : ''}</td>
                        <td className={styles.num}>{l.lastSeen ? ago(l.lastSeen) : ''}</td>
                      </tr>,
                      open === key && (
                        <tr key={`d-${key}`}>
                          <td colSpan={8} className={styles.detailCell}>
                            <div className={styles.twoCol}>
                              <div>
                                <h4>Their compile errors here</h4>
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
                                <h4>Checks that failed</h4>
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
                                <p className={styles.muted}>
                                  Page visits: {l.pageVisits} · "Why?" opened: {l.whys} · Find it right / wrong: {l.findItRight} / {l.findItWrong}
                                  {l.firstSeen && ` · first there ${dateTime(l.firstSeen)}`}
                                </p>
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
          </div>
        );
      })}
    </>
  );
}

/** Every event, newest first, filterable, with older pages on demand and new ones arriving live. */
function Timeline({ mentor, login, live }: { mentor: MentorApi; login: string; live: ActivityEvent[] }): JSX.Element {
  const [groups, setGroups] = useState<Set<string>>(() => new Set(EVENT_GROUPS.map((g) => g.id).filter((g) => g !== 'clicks')));
  const [showActive, setShowActive] = useState(false);
  const [events, setEvents] = useState<ActivityEvent[]>();
  const [more, setMore] = useState(true);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const types = useMemo(() => {
    const t = EVENT_GROUPS.filter((g) => groups.has(g.id)).flatMap((g) => g.types);
    return showActive ? [...t, 'active'] : t;
  }, [groups, showActive]);
  const typeParam = types.join(',');
  const since = useMemo(() => new Date().toISOString(), [typeParam]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setEvents(undefined);
    setMore(true);
    if (!typeParam) return setEvents([]);
    mentor.events(login, { type: typeParam, limit: 300 }).then((r) => {
      setEvents(r.events);
      setMore(r.events.length === 300);
    });
  }, [mentor, login, typeParam]);
  const older = () => {
    const last = events?.at(-1);
    if (!last) return;
    void mentor.events(login, { type: typeParam, before: last.t, limit: 300 }).then((r) => {
      setEvents((e) => [...(e ?? []), ...r.events]);
      setMore(r.events.length === 300);
    });
  };
  const wanted = new Set(types);
  const all = [...live.filter((e) => e.t > since && wanted.has(e.type)), ...(events ?? [])];
  let day = '';

  return (
    <div className={styles.section}>
      <div className={styles.filters}>
        {EVENT_GROUPS.map((g) => (
          <label key={g.id}>
            <input
              type="checkbox"
              checked={groups.has(g.id)}
              onChange={(e) =>
                setGroups((s) => {
                  const n = new Set(s);
                  if (e.target.checked) n.add(g.id);
                  else n.delete(g.id);
                  return n;
                })
              }
            />{' '}
            {g.label}
          </label>
        ))}
        <label>
          <input type="checkbox" checked={showActive} onChange={(e) => setShowActive(e.target.checked)} /> Active-minute pings
        </label>
      </div>
      {!events ? (
        <p className={styles.muted}>Loading…</p>
      ) : all.length === 0 ? (
        <p className={styles.muted}>Nothing here.</p>
      ) : (
        <ol className={styles.timeline}>
          {all.map((e, i) => {
            const d = describe(e);
            const key = `${e.t}-${e.type}-${i}`;
            const thisDay = new Date(e.t).toDateString();
            const head = thisDay !== day ? (day = thisDay) : undefined;
            const hasDetail = Boolean(d.detail?.some((l) => l.trim()));
            return [
              head && (
                <li key={`day-${key}`} className={styles.dayHead}>
                  {new Date(e.t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                </li>
              ),
              <li key={key} className={clsx(styles.event, d.tone === 'bad' && styles.eventBad, d.tone === 'good' && styles.eventGood)}>
                <button type="button" className={styles.eventLine} disabled={!hasDetail} onClick={() => setOpen((s) => (s.has(key) ? new Set([...s].filter((x) => x !== key)) : new Set([...s, key])))}>
                  <span className={styles.eventTime}>{time(e.t)}</span>
                  <i className={`codicon codicon-${d.icon}`} aria-hidden />
                  <span className={styles.eventText}>{d.text}</span>
                  <span className={styles.eventMeta}>
                    {e.src}
                    {e.project && ` · ${e.project}`}
                    {e.lesson && ` · ${e.lesson}`}
                  </span>
                  {hasDetail && <i className={`codicon codicon-chevron-${open.has(key) ? 'down' : 'right'}`} aria-hidden />}
                </button>
                {open.has(key) && hasDetail && <pre className={styles.eventDetail}>{d.detail!.join('\n')}</pre>}
              </li>,
            ];
          })}
        </ol>
      )}
      {events && more && (
        <button type="button" className={styles.smallButton} onClick={older}>
          Load older
        </button>
      )}
    </div>
  );
}

/** Their files as they typed them: pick a file, then step or play through its snapshots, changes marked. */
function Files({ mentor, login, projects }: { mentor: MentorApi; login: string; projects: string[] }): JSX.Element {
  const [project, setProject] = useState(projects[0]);
  const [files, setFiles] = useState<{ path: string; count: number; first: string; last: string }[]>();
  const [file, setFile] = useState<string>();
  const [snaps, setSnaps] = useState<Snapshot[]>();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!project) return;
    setFiles(undefined);
    setFile(undefined);
    void mentor.files(login, project).then((r) => setFiles(r.files));
  }, [mentor, login, project]);
  useEffect(() => {
    if (!project || !file) return;
    setSnaps(undefined);
    setPlaying(false);
    void mentor.history(login, project, file).then((r) => {
      setSnaps(r.snapshots);
      setAt(r.snapshots.length - 1);
    });
  }, [mentor, login, project, file]);
  useEffect(() => {
    if (!playing || !snaps) return undefined;
    const t = setInterval(() => setAt((i) => (i + 1 < snaps.length ? i + 1 : (setPlaying(false), i))), 700);
    return () => clearInterval(t);
  }, [playing, snaps]);

  const diff = useMemo(() => (snaps && snaps[at] ? diffLines(at > 0 ? snaps[at - 1].content : '', snaps[at].content) : []), [snaps, at]);

  if (!projects.length) return <p className={styles.muted}>No typing recorded yet (it comes from VS Code in the IDE).</p>;
  return (
    <div className={styles.section}>
      <div className={styles.filters}>
        <select value={project} onChange={(e) => setProject(e.target.value)} aria-label="Project">
          {projects.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select value={file ?? ''} onChange={(e) => setFile(e.target.value || undefined)} aria-label="File">
          <option value="">{files ? `Pick a file (${files.length})` : 'Loading…'}</option>
          {files?.map((f) => (
            <option key={f.path} value={f.path}>
              {f.path} ({f.count} versions, last {ago(f.last)})
            </option>
          ))}
        </select>
      </div>
      {file && !snaps && <p className={styles.muted}>Loading…</p>}
      {snaps && snaps.length > 0 && (
        <>
          <div className={styles.replayBar}>
            <button type="button" className={styles.smallButton} onClick={() => setAt((i) => Math.max(0, i - 1))} disabled={at === 0} aria-label="Previous version">
              <i className="codicon codicon-chevron-left" />
            </button>
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => {
                if (at === snaps.length - 1) setAt(0);
                setPlaying((p) => !p);
              }}
              aria-label={playing ? 'Pause' : 'Play'}>
              <i className={`codicon codicon-${playing ? 'debug-pause' : 'play'}`} />
            </button>
            <button type="button" className={styles.smallButton} onClick={() => setAt((i) => Math.min(snaps.length - 1, i + 1))} disabled={at === snaps.length - 1} aria-label="Next version">
              <i className="codicon codicon-chevron-right" />
            </button>
            <input type="range" min={0} max={snaps.length - 1} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Version" />
            <span className={styles.muted}>
              {at + 1} of {snaps.length} · {dateTime(snaps[at].t)} ({ago(snaps[at].t)}) · +{diff.filter((l) => l.kind === 'add').length} −{diff.filter((l) => l.kind === 'del').length}
            </span>
          </div>
          <pre className={styles.code}>
            {diff.map((l, i) => (
              <div key={i} className={clsx(styles.codeLine, l.kind === 'add' && at > 0 && styles.codeAdd, l.kind === 'del' && styles.codeDel)}>
                <span className={styles.codeNum}>{l.kind === 'del' ? '' : l.n}</span>
                <span className={styles.codeMark}>{at > 0 && l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ' '}</span>
                {l.text}
              </div>
            ))}
          </pre>
        </>
      )}
    </div>
  );
}

/** The student's plain-text log, as the server app's People page shows it. */
function ServerLog({ mentor, login }: { mentor: MentorApi; login: string }): JSX.Element {
  const [lines, setLines] = useState<string[]>();
  useEffect(() => void mentor.log(login).then((r) => setLines(r.lines)), [mentor, login]);
  if (!lines) return <p className={styles.muted}>Loading…</p>;
  if (!lines.length) return <p className={styles.muted}>Nothing logged.</p>;
  return <pre className={styles.code}>{[...lines].reverse().join('\n')}</pre>;
}
