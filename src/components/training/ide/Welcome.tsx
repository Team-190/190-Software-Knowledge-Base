import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import clsx from 'clsx';
import { useEffect, useMemo, useState, type JSX } from 'react';
import '@vscode/codicons/dist/codicon.css';
import { Api, useApiBase, versionLines, type ProjectInfo, type ServerVersion, type User } from './api';
import styles from './ide.module.css';
import QuickInput, { type QuickItem } from './shell/QuickInput';

/**
 * /ide with no project: VS Code with no folder open. The Welcome editor lists recent projects and
 * everything there is to open: the training tracks and the team's real robot code.
 */
export default function Welcome(): JSX.Element {
  const { api: apiBase } = useApiBase();
  const api = useMemo(() => new Api(apiBase), [apiBase]);
  const history = useHistory();
  const icon = useBaseUrl('/img/training/wpilib/wpilib-icon.svg');
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [projects, setProjects] = useState<ProjectInfo[]>();
  const [error, setError] = useState<string>();
  const [serverVersion, setServerVersion] = useState<ServerVersion>();
  /** The open quick pick: the project list or the account menu. */
  const [picking, setPicking] = useState<'projects' | 'account' | null>(null);

  useEffect(() => {
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => {
        setUser(null);
        setError('Could not reach the training server. It may be down; ask a mentor.');
      });
  }, [api]);
  useEffect(() => {
    if (user) api.version().then(setServerVersion).catch(() => undefined);
  }, [api, user]);
  useEffect(() => {
    if (user) api.projects().then(setProjects).catch((e: Error) => setError(e.message));
  }, [api, user]);

  const open = (id: string) => history.push(`/ide?course=${encodeURIComponent(id)}`);
  const recent = (projects ?? []).filter((p) => p.opened);
  /** The IDE tour runs inside a project: the last one opened, else Plain Java (or the first track). */
  const tourProject = () => recent[0]?.id ?? (projects ?? []).find((p) => p.id === 'plain-java')?.id ?? (projects ?? []).find((p) => p.kind === 'course')?.id;
  const takeTour = () => {
    const id = tourProject();
    if (id) history.push(`/ide?${new URLSearchParams({ course: id, tour: '1' })}`);
  };
  // /ide?tour=1 with no project (the site's "Take the IDE tour" links): pick one and start it there.
  const tourAsked = new URLSearchParams(window.location.search).get('tour') === '1';
  useEffect(() => {
    if (!tourAsked || !projects) return;
    const id = tourProject();
    if (id) history.replace(`/ide?${new URLSearchParams({ course: id, tour: '1' })}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the projects are in
  }, [tourAsked, projects]);
  const tracks = (projects ?? []).filter((p) => p.kind === 'course');
  const team = (projects ?? []).filter((p) => p.kind === 'team');
  const items: QuickItem[] = [...(projects ?? [])]
    .sort((a, b) => Number(b.opened) - Number(a.opened))
    .map((p) => ({
      id: p.id,
      label: p.title,
      detail: p.kind === 'team' ? `${p.repo} · your branch ${p.branch}` : `training · ${p.lessons ?? 0} lessons`,
      icon: p.kind === 'team' ? 'repo' : 'mortar-board',
      run: () => open(p.id),
    }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'r' || e.key === 'o')) {
        e.preventDefault();
        setPicking('projects');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  if (user === undefined) return <div className={clsx(styles.ide, styles.center)}>Loading…</div>;
  if (user === null) {
    const returnTo = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/ide';
    return (
      <div className={clsx(styles.ide, styles.center)}>
        <img src={icon} width={64} height={64} alt="" />
        {error ? (
          <p className={styles.warn}>{error}</p>
        ) : (
          <>
            <h2>Sign in to code</h2>
            {window.location.search.includes('not-a-member') && (
              <p className={styles.warn}>That GitHub account isn't in the Team-190 organization yet. Ask a mentor to add you, then try again.</p>
            )}
            {window.location.search.includes('no-name') && <NoNameWarning />}
            <p>Your code is saved to GitHub, in the Team-190 organization.</p>
            <TrackingNotice />
            <a className={styles.vsButton} href={api.loginUrl(returnTo)}>
              <i className="codicon codicon-github" /> Sign in with GitHub
            </a>
          </>
        )}
        <a className={styles.linkButton} href="/">
          Back to frc190code.com
        </a>
      </div>
    );
  }

  const row = (p: ProjectInfo) => (
    <li key={p.id}>
      <button type="button" className={styles.welcomeLink} onClick={() => open(p.id)}>
        {p.title}
      </button>
      <span className={styles.muted}>{p.kind === 'team' ? p.repo : `${p.lessons ?? 0} lessons`}</span>
    </li>
  );

  return (
    <div className={styles.ide}>
      <header className={styles.titleBar}>
        <a href="/" className={styles.titleBack} title="Back to frc190code.com" aria-label="Back to frc190code.com">
          <i className="codicon codicon-arrow-left" />
          <span>Knowledge Base</span>
        </a>
        <span className={styles.titleSpacer} />
        <button type="button" className={styles.commandCenter} onClick={() => setPicking('projects')} title="Open a project (Ctrl+R)">
          <i className="codicon codicon-search" />
          <span>Welcome</span>
        </button>
        <span className={styles.titleSpacer} />
      </header>
      <div className={styles.main}>
        <nav className={styles.activityBar} aria-label="Views">
          <button type="button" title="Explorer" aria-label="Explorer" aria-pressed className={clsx(styles.activityItem, styles.activityActive)}>
            <i className="codicon codicon-files" />
          </button>
          <span className={styles.titleSpacer} />
          <button type="button" title={`${user.login} (GitHub)`} aria-label="Account" className={styles.activityItem} onClick={() => setPicking('account')}>
            <i className="codicon codicon-account" />
          </button>
        </nav>
        <aside className={styles.sideBar} style={{ width: 260 }}>
          <div className={styles.view}>
            <div className={styles.viewTitle}>
              <span>Explorer</span>
            </div>
            <div className={styles.viewSection}>
              <i className="codicon codicon-chevron-down" />
              No Folder Opened
            </div>
            <div className={styles.welcomeSide}>
              <p>You have not yet opened a folder.</p>
              <button type="button" className={styles.vsButton} onClick={() => setPicking('projects')}>
                Open Folder
              </button>
            </div>
          </div>
        </aside>
        <section className={styles.editorArea}>
          <div className={styles.tabBar} role="tablist">
            <div className={styles.tabScroll}>
              <div className={clsx(styles.tab, styles.tabActive)} role="tab" aria-selected>
                <span className={styles.tabLabel}>
                  <img src={icon} width={16} height={16} alt="" />
                  Welcome
                </span>
              </div>
            </div>
          </div>
          <div className={styles.welcome}>
            <div className={styles.welcomeHead}>
              <h1>FRC 190 Training</h1>
              <p>WPILib VS Code, in your browser</p>
            </div>
            <div className="tour-cards">
              <button type="button" className="tour-card" onClick={takeTour} disabled={!projects?.length}>
                <strong>🧭 Take the IDE tour</strong>
                <span>Every part of the IDE, one at a time. You try each one as you go.</span>
              </button>
              <a className="tour-card" href="/api/tour">
                <strong>🧭 Take the API docs tour</strong>
                <span>How to search the docs and read a class's page.</span>
              </a>
              {user.mentor && (
                <a className="tour-card mentor-card" href="/mentor">
                  <strong>📈 Student progress</strong>
                  <span>How every student is doing. Only mentors see this.</span>
                </a>
              )}
            </div>
            <div className={styles.welcomeCols}>
              <div>
                <h2>Start</h2>
                <ul className={styles.welcomeList}>
                  <li>
                    <button type="button" className={styles.welcomeLink} onClick={() => setPicking('projects')}>
                      <i className="codicon codicon-folder-opened" /> Open Project…
                    </button>
                  </li>
                  <li>
                    <a className={styles.welcomeLink} href="/training/TRAINING_OVERVIEW">
                      <i className="codicon codicon-mortar-board" /> Browse the lessons
                    </a>
                  </li>
                </ul>
                <h2>Recent</h2>
                {projects === undefined ? (
                  <p className={styles.muted}>Loading…</p>
                ) : recent.length ? (
                  <ul className={styles.welcomeList}>{recent.map(row)}</ul>
                ) : (
                  <p className={styles.muted}>Nothing yet. Open a project to start.</p>
                )}
                {error && <p className={styles.warn}>{error}</p>}
                <TrackingNotice />
              </div>
              <div>
                <h2>Training tracks</h2>
                <ul className={styles.welcomeList}>{tracks.map(row)}</ul>
                <h2>Team robot code</h2>
                <p className={styles.muted}>The real code, on your own branch. Experiment freely: main is never changed.</p>
                <ul className={styles.welcomeList}>{team.map(row)}</ul>
              </div>
            </div>
          </div>
        </section>
      </div>
      <footer className={styles.statusBar}>
        <span className={styles.statusRemote} title="FRC 190 training server">
          <i className="codicon codicon-remote" />
        </span>
        <span className={styles.titleSpacer} />
        {serverVersion && (
          <span className={styles.statusItem} title={versionLines(serverVersion).join('\n')}>
            <i className="codicon codicon-server" /> {serverVersion.server.version}
          </span>
        )}
        <span className={styles.statusItem}>{user.login}</span>
      </footer>
      {picking === 'projects' && <QuickInput placeholder="Select a project to open" items={items} onClose={() => setPicking(null)} />}
      {picking === 'account' && (
        <QuickInput
          placeholder={`Signed in as ${user.login} (GitHub)`}
          items={[
            { id: 'site', label: 'Back to frc190code.com', icon: 'home', run: () => void (window.location.href = '/') },
            ...(user.mentor ? [{ id: 'mentor', label: 'Student Progress (Mentors)', icon: 'pulse', run: () => void (window.location.href = '/mentor') }] : []),
            { id: 'out', label: 'Sign Out', icon: 'sign-out', run: () => void api.logout().then(() => window.location.reload()) },
          ]}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}

/** Shown after a sign-in refused because the GitHub profile has no Name (see /auth/callback). */
export function NoNameWarning(): JSX.Element {
  return (
    <p className={styles.warn}>
      Your GitHub profile has no name, so mentors can't tell who you are. Set <b>Name</b> (your real name) at{' '}
      <a href="https://github.com/settings/profile" target="_blank" rel="noreferrer">
        github.com/settings/profile
      </a>
      , then sign in again.
    </p>
  );
}

/**
 * Students are told, where they sign in, while a project opens and on the Welcome page, that mentors see what they do in
 * the IDE (the mentors' page, /mentor: clicks, edits, builds, checks, time on each lesson).
 */
export function TrackingNotice(): JSX.Element {
  return (
    <p className={styles.muted}>
      <i className="codicon codicon-eye" /> This IDE tracks some of your activity so we can better improve the trainings!
    </p>
  );
}
