import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import clsx from 'clsx';
import { useEffect, useMemo, useState, type JSX } from 'react';
import '@vscode/codicons/dist/codicon.css';
import { Api, useApiBase, type ProjectInfo, type User } from './api';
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
  const [picking, setPicking] = useState(false);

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
    if (user) api.projects().then(setProjects).catch((e: Error) => setError(e.message));
  }, [api, user]);

  const open = (id: string) => history.push(`/ide?course=${encodeURIComponent(id)}`);
  const recent = (projects ?? []).filter((p) => p.opened);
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
        setPicking(true);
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
            <p>Your code is saved to GitHub, in the Team-190 organization.</p>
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
        <span className={styles.titleSpacer} />
        <button type="button" className={styles.commandCenter} onClick={() => setPicking(true)} title="Open a project (Ctrl+R)">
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
              <button type="button" className={styles.vsButton} onClick={() => setPicking(true)}>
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
            <div className={styles.welcomeCols}>
              <div>
                <h2>Start</h2>
                <ul className={styles.welcomeList}>
                  <li>
                    <button type="button" className={styles.welcomeLink} onClick={() => setPicking(true)}>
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
        <span className={styles.statusItem}>{user.login}</span>
      </footer>
      {picking && <QuickInput placeholder="Select a project to open" items={items} onClose={() => setPicking(false)} />}
    </div>
  );
}
