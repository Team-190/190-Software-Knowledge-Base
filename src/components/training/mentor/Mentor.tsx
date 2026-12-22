import { useHistory, useLocation } from '@docusaurus/router';
import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import '@vscode/codicons/dist/codicon.css';
import { Api, useApiBase, type User } from '../ide/api';
import { MentorApi, type ActivityEvent } from './api';
import Lessons from './Lessons';
import OverviewView from './Overview';
import Student from './Student';
import styles from './mentor.module.css';

/** A live event from the server (/api/mentor/live). */
export type LiveEvent = { login: string; event: ActivityEvent };

/**
 * Hears every student's events as they happen (or one student's), reconnecting when the socket
 * drops. Mentors only: the server closes it for anyone else.
 */
export function useLive(mentor: MentorApi, login: string | undefined, onEvent: (e: LiveEvent) => void): boolean {
  const [connected, setConnected] = useState(false);
  const fn = useRef(onEvent);
  fn.current = onEvent;
  useEffect(() => {
    let sock: WebSocket | undefined;
    let closed = false;
    const connect = () => {
      sock = new WebSocket(mentor.liveUrl(login));
      sock.onopen = () => setConnected(true);
      sock.onmessage = (m) => fn.current(JSON.parse(String(m.data)) as LiveEvent);
      sock.onclose = (ev) => {
        setConnected(false);
        if (!closed && ev.code !== 4403 && ev.code !== 4401) setTimeout(connect, 3000);
      };
    };
    connect();
    return () => {
      closed = true;
      sock?.close();
    };
  }, [mentor, login]);
  return connected;
}

/**
 * /mentor: how the students are doing, for mentors only (the server refuses everyone else, and
 * re-checks the mentor team). ?student=<login> opens one student; ?view=lessons&course=<id> shows
 * where students get stuck in a course.
 */
export default function Mentor(): JSX.Element {
  const { api: base } = useApiBase();
  const api = useMemo(() => new Api(base), [base]);
  const mentor = useMemo(() => new MentorApi(api), [api]);
  const { search } = useLocation();
  const history = useHistory();
  const params = new URLSearchParams(search);
  const student = params.get('student') ?? undefined;
  const view = params.get('view') === 'lessons' ? 'lessons' : 'students';
  const [user, setUser] = useState<User | null | undefined>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => {
        setUser(null);
        setError('Could not reach the training server.');
      });
  }, [api]);

  const go = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    history.push(`/mentor${p.toString() ? `?${p}` : ''}`);
  };

  if (user === undefined) return <div className={styles.center}>Loading…</div>;
  if (user === null) {
    return (
      <div className={styles.center}>
        <h1>Student progress</h1>
        {error ? <p className={styles.bad}>{error}</p> : <p>For mentors. Sign in with your GitHub account.</p>}
        <a className="button button--primary" href={api.loginUrl('/mentor')}>
          <i className="codicon codicon-github" /> Sign in with GitHub
        </a>
      </div>
    );
  }
  if (!user.mentor) {
    return (
      <div className={styles.center}>
        <h1>Mentors only</h1>
        <p>This page shows how students are doing in the training. It's for members of the mentors team on GitHub.</p>
        <a className="button button--secondary" href="/ide">
          Back to the IDE
        </a>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>
          <button type="button" className={styles.crumb} onClick={() => go({})}>
            Student progress
          </button>
          {student && (
            <>
              <i className="codicon codicon-chevron-right" /> <span>{student}</span>
            </>
          )}
        </h1>
        {!student && (
          <div className={styles.tabs} role="tablist">
            <button type="button" role="tab" aria-selected={view === 'students'} className={clsx(styles.tab, view === 'students' && styles.tabOn)} onClick={() => go({})}>
              <i className="codicon codicon-person" /> Students
            </button>
            <button type="button" role="tab" aria-selected={view === 'lessons'} className={clsx(styles.tab, view === 'lessons' && styles.tabOn)} onClick={() => go({ view: 'lessons', course: params.get('course') ?? undefined })}>
              <i className="codicon codicon-mortar-board" /> Where students get stuck
            </button>
          </div>
        )}
      </header>
      {student ? (
        <Student key={student} mentor={mentor} login={student} tab={params.get('tab') ?? undefined} onTab={(tab) => go({ student, tab })} />
      ) : view === 'lessons' ? (
        <Lessons mentor={mentor} course={params.get('course') ?? undefined} onCourse={(course) => go({ view: 'lessons', course })} onStudent={(s) => go({ student: s })} />
      ) : (
        <OverviewView mentor={mentor} onStudent={(s) => go({ student: s })} />
      )}
    </div>
  );
}
