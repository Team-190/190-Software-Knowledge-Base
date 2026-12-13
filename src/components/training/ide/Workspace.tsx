import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import clsx from 'clsx';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import '@vscode/codicons/dist/codicon.css';
import { entryName, loadApiIndex, urlOf, type ApiEntry } from '@site/src/components/apidocs';
import ApiSearch from '@site/src/components/apidocs/ApiSearch';
import ApiViewer from '@site/src/components/apidocs/ApiViewer';
import { Api, useApiBase, versionLines, type CourseInfo, type OpenResult, type ServerVersion, type TreeEntry, type User } from './api';
import DriverStation from './DriverStation';
import PathPlannerPane from './PathPlannerPane';
import styles from './ide.module.css';
import { DEFAULT_LAYOUT, useLayout } from './layout';
import Sash from './shell/Sash';
import { toolById, type ToolContext, type ToolId } from './tools';
import { NoNameWarning } from './Welcome';

type Props = {
  course: string;
  lesson?: string;
  file?: string;
};

/** Below this width only one tool pane shows beside VS Code (the most recently opened). */
const NARROW_PX = 1100;
const MIN_GROUP_PX = 220;
/** The robot program died: the sim panes say so instead of retrying forever. */
const ROBOT_CRASH = /The robot program quit unexpectedly|Unhandled exception/;

function WpilibLogo({ size = 16 }: { size?: number }): JSX.Element {
  const base = useBaseUrl('/img/training/wpilib/');
  return <img src={`${base}wpilib-icon.svg`} width={size} height={size} alt="" aria-hidden className={styles.wLogo} />;
}

/**
 * The training IDE for one project: the student's real VS Code (code-server in their sandbox on
 * the training server, in an iframe) with the tools beside it as split panes: Driver Station,
 * AdvantageScope, PathPlanner, API docs. VS Code's own extension (platform/vscode-extension) asks
 * for tools through the server; this page listens on the project's console websocket and opens
 * them, by itself when the sim starts or a path is opened (unless the student closed that tool).
 */
export default function Workspace({ course, lesson, file }: Props): JSX.Element {
  const { api: apiBase, ascope } = useApiBase();
  const { siteConfig } = useDocusaurusContext();
  const pathPlannerUrl = siteConfig.customFields?.pathPlannerUrl ? String(siteConfig.customFields.pathPlannerUrl) : undefined;
  const api = useMemo(() => new Api(apiBase), [apiBase]);
  const history = useHistory();
  const [layout, update] = useLayout(course);

  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [courses, setCourses] = useState<CourseInfo[]>([]);
  const [opened, setOpened] = useState<OpenResult>();
  const [openError, setOpenError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [tree, setTree] = useState<TreeEntry[]>([]);
  const [error, setError] = useState<string>();
  /** Set when a mentor signed this person out from the server app (the console closes with 4401). */
  const [signedOut, setSignedOut] = useState(false);
  const [simRunning, setSimRunning] = useState(false);
  const [simEnded, setSimEnded] = useState<'crashed' | 'exited' | null>(null);
  const simCrashSeen = useRef(false);
  const [serverVersion, setServerVersion] = useState<ServerVersion>();
  /** The server announced a restart for an update: when it goes down (ms epoch), and why. */
  const [restart, setRestart] = useState<{ at: number; reason: string }>();
  const [now, setNow] = useState(() => Date.now());
  const [narrow, setNarrow] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [docsQuery, setDocsQuery] = useState('');
  const [docsUrl, setDocsUrl] = useState<string>();
  const [docsSelected, setDocsSelected] = useState<string>();
  const [lessonRefs, setLessonRefs] = useState<{ label: string; name: string }[]>([]);
  const [ascopeSeen, setAscopeSeen] = useState(false);
  const [ascopeKey, setAscopeKey] = useState(0);
  const groupsRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ a: 0, b: 0, px: 0 });

  const courseInfo = courses.find((c) => c.id === course);
  const isTeam = opened?.kind === 'team';
  const toolCtx: ToolContext = { hasPaths: tree.some((e) => e.path.startsWith('src/main/deploy/pathplanner/')), pathPlannerUrl };
  const toolCtxRef = useRef(toolCtx);
  toolCtxRef.current = toolCtx;
  const ascopeUrl = `${ascope}/?nt=${encodeURIComponent(api.wsUrl(`/api/workspaces/${course}/nt`))}`;

  /** The lesson page this IDE was opened for, or the site home. */
  const lessonDoc = lesson && courseInfo && !isTeam ? courseInfo.lessons.find((l) => l.id === lesson)?.doc : undefined;
  const backHref = lessonDoc ? `/${lessonDoc}` : '/';
  const backHrefRef = useRef(backHref);
  backHrefRef.current = backHref;

  // ---- tools --------------------------------------------------------------------------------
  /** Opens a tool pane. 'auto' respects the student having closed it before; 'manual' resets that. */
  const openTool = useCallback(
    (id: ToolId, how: 'manual' | 'auto' = 'manual') => {
      if (!toolById(id).available(toolCtxRef.current)) return;
      update((l) => {
        if (how === 'auto' && l.dismissed.includes(id)) return {};
        return {
          tools: l.tools.includes(id) ? (narrow ? [...l.tools.filter((t) => t !== id), id] : l.tools) : [...l.tools, id],
          dismissed: how === 'manual' ? l.dismissed.filter((t) => t !== id) : l.dismissed,
        };
      });
    },
    [update, narrow],
  );
  const openToolRef = useRef(openTool);
  openToolRef.current = openTool;
  const closeTool = useCallback(
    (id: ToolId) => update((l) => ({ tools: l.tools.filter((t) => t !== id), dismissed: l.dismissed.includes(id) ? l.dismissed : [...l.dismissed, id] })),
    [update],
  );
  const popOut = (id: ToolId) => {
    const url = id === 'ascope' ? ascopeUrl : id === 'pathplanner' ? pathPlannerUrl : undefined;
    if (!url) return;
    window.open(url, `frc190-${id}`, 'noopener');
    closeTool(id);
  };

  // Sim started → Driver Station + AdvantageScope (unless the student closed them before).
  const wasRunning = useRef(false);
  useEffect(() => {
    if (simRunning && !wasRunning.current) {
      openTool('ds', 'auto');
      openTool('ascope', 'auto');
      setAscopeSeen(true);
    }
    wasRunning.current = simRunning;
  }, [simRunning, openTool]);

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < NARROW_PX);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ---- API docs -----------------------------------------------------------------------------
  useEffect(() => {
    if (!lesson) return;
    fetch(`/apirefs/${course}.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((all: Record<string, string[]>) =>
        setLessonRefs((all[lesson] ?? []).map((name) => ({ name, label: name.replace(/^\w+:/, '').replace('#', '.') }))),
      )
      .catch(() => undefined);
  }, [course, lesson]);

  const showDoc = useCallback(
    (e: ApiEntry) => {
      setDocsUrl(urlOf(e));
      setDocsSelected(entryName(e));
      openTool('docs');
    },
    [openTool],
  );

  /** "Look Up in API Docs" from VS Code: `Class.member` or a word. */
  const lookUp = useCallback(
    async (query: string) => {
      openTool('docs');
      if (!query) return;
      const index = await loadApiIndex().catch(() => undefined);
      const dot = query.lastIndexOf('.');
      const word = dot >= 0 ? query.slice(dot + 1) : query;
      const hit = index && ((dot >= 0 && index.resolve(query)) || (/^[A-Z]/.test(word) && index.resolve(word)));
      if (hit) {
        showDoc(hit);
        setDocsQuery('');
      } else setDocsQuery(query);
    },
    [openTool, showDoc],
  );
  const lookUpRef = useRef(lookUp);
  lookUpRef.current = lookUp;

  // ---- session ------------------------------------------------------------------------------
  useEffect(() => {
    api.me().then((r) => setUser(r.user)).catch(() => {
      setUser(null);
      setError('Could not reach the training server. It may be down; ask a mentor.');
    });
    api.courses().then(setCourses).catch(() => undefined);
    api.version().then(setServerVersion).catch(() => undefined);
  }, [api]);

  // ---- open the project (clone, start the sandbox and VS Code) --------------------------------
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setOpenError(undefined);
    api
      .open(course, file ? { file } : undefined)
      .then((r) => {
        if (cancelled) return;
        setOpened(r);
        setTree(r.tree);
        setSimRunning(r.status.simRunning ?? false);
      })
      .catch((e: Error) => !cancelled && setOpenError(e.message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, course, attempt]);

  const refreshTree = useCallback(() => {
    api.tree(course).then((r) => setTree(r.tree)).catch(() => undefined);
  }, [api, course]);

  // ---- console websocket: sim status, git events, and what VS Code asks this page to do -----------
  useEffect(() => {
    if (!opened) return undefined;
    let ws: WebSocket | undefined;
    let closed = false;
    const connect = () => {
      ws = new WebSocket(api.wsUrl(`/api/workspaces/${course}/console`));
      ws.onopen = () => void api.status(course).then((s) => setSimRunning(s.simRunning ?? false)).catch(() => undefined);
      ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'output') {
          if (ROBOT_CRASH.test(msg.text)) simCrashSeen.current = true;
        } else if (msg.type === 'server' && msg.event === 'restarting') {
          setRestart({ at: Date.now() + (Number(msg.seconds) || 0) * 1000, reason: String(msg.reason ?? 'an update') });
        } else if (msg.type === 'status') {
          if (msg.state === 'sim-starting') {
            simCrashSeen.current = false;
            setSimEnded(null);
          }
          if (msg.state === 'sim-running' || msg.state === 'sim-starting') setSimRunning(true);
          if (msg.state === 'sim-stopped') {
            setSimRunning(false);
            setSimEnded(simCrashSeen.current ? 'crashed' : 'exited');
          }
        } else if (msg.type === 'git') {
          if (msg.event === 'pulled' || msg.event === 'toolchain-update') refreshTree();
        } else if (msg.type === 'ui') {
          if (msg.action === 'openTool') {
            if (msg.tool === 'pathplanner') refreshTree();
            openToolRef.current(msg.tool as ToolId, msg.auto ? 'auto' : 'manual');
          } else if (msg.action === 'docs') void lookUpRef.current(String(msg.query ?? ''));
          else if (msg.action === 'navigate') {
            if (msg.to === 'welcome') history.push('/ide');
            else window.location.href = backHrefRef.current;
          }
        }
      };
      ws.onclose = (ev) => {
        if (ev.code === 4401) {
          // Signed out (by a mentor, or the session ended): back to the sign-in page.
          setSignedOut(true);
          setUser(null);
          return;
        }
        if (!closed) setTimeout(connect, 3000);
      };
    };
    connect();
    return () => {
      closed = true;
      ws?.close();
    };
  }, [api, course, opened, refreshTree, history]);

  // An update restart: count down, then go back to the knowledge base. VS Code saves files as you
  // type, and the server commits every open workspace before it goes down.
  useEffect(() => {
    if (!restart) return undefined;
    const tick = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= restart.at) {
        clearInterval(tick);
        window.location.href = backHrefRef.current;
      }
    }, 250);
    return () => clearInterval(tick);
  }, [restart]);

  const simulateAgain = () => void api.startSim(course).catch(() => undefined);

  // ---- render: signed out -------------------------------------------------------------------
  const returnTo = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/ide';
  if (error && user === null) return <div className={clsx(styles.ide, styles.center)}>{error}</div>;
  if (user === undefined) return <div className={clsx(styles.ide, styles.center)}>Loading…</div>;
  if (user === null) {
    const notMember = typeof window !== 'undefined' && window.location.search.includes('not-a-member');
    return (
      <div className={clsx(styles.ide, styles.center)}>
        <WpilibLogo size={64} />
        <h2>Sign in to code</h2>
        {notMember && <p className={styles.warn}>That GitHub account isn't in the Team-190 organization yet. Ask a mentor to add you, then try again.</p>}
        {typeof window !== 'undefined' && window.location.search.includes('no-name') && <NoNameWarning />}
        {signedOut && <p className={styles.warn}>You were signed out of the training server. Your work was saved; sign in again to keep going.</p>}
        <p>Your code is saved to your own repository in the Team-190 GitHub organization.</p>
        <a className={styles.vsButton} href={api.loginUrl(returnTo)}>
          <i className="codicon codicon-github" /> Sign in with GitHub
        </a>
        <a className={styles.linkButton} href="/">
          Back to frc190code.com
        </a>
      </div>
    );
  }

  // ---- render: opening ----------------------------------------------------------------------
  if (!opened?.editor) {
    return (
      <div className={clsx(styles.ide, styles.center)}>
        <WpilibLogo size={48} />
        {openError ? (
          <>
            <p className={styles.warn}>Could not open {course}: {openError}</p>
            <button type="button" className={styles.vsButton} onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </>
        ) : opened ? (
          <p className={styles.warn}>This training server has no VS Code (a development server without LOCAL_CODE_SERVER).</p>
        ) : (
          <>
            <p>Starting VS Code for {courseInfo?.title ?? course}…</p>
            <p className={styles.muted}>The first time takes a minute: your repository is cloned and your sandbox starts.</p>
          </>
        )}
        <a className={styles.linkButton} href={backHref}>
          {lessonDoc ? 'Back to the lesson' : 'Back to frc190code.com'}
        </a>
        {serverVersion && <p className={styles.muted} title={versionLines(serverVersion).join('\n')}>{versionLines(serverVersion)[0]}</p>}
      </div>
    );
  }

  // ---- render: VS Code + tools ----------------------------------------------------------------
  const visibleTools = narrow ? layout.tools.slice(-1) : layout.tools;
  const groupIds = ['code', ...visibleTools];
  const weight = (id: string) => layout.weights[id] ?? 2;
  const startGroupDrag = (left: string, right: string) => {
    const width = groupsRef.current?.clientWidth ?? 1000;
    const total = groupIds.reduce((s, id) => s + weight(id), 0);
    dragStart.current = { a: weight(left), b: weight(right), px: width / total };
  };
  const moveGroupSash = (left: string, right: string, dx: number) => {
    const { a, b, px } = dragStart.current;
    const min = MIN_GROUP_PX / px;
    const na = Math.min(Math.max(a + dx / px, min), a + b - min);
    update((l) => ({ weights: { ...l.weights, [left]: na, [right]: a + b - na } }));
  };

  const renderTool = (id: ToolId): ReactNode => {
    switch (id) {
      case 'ds':
        return (
          <div className={styles.toolScroll}>
            <DriverStation url={api.wsUrl(`/api/workspaces/${course}/halsim`)} running={simRunning} hiddenTypes={course === 'xrp' ? [] : ['DIO']} />
          </div>
        );
      case 'ascope':
        return simRunning || ascopeSeen ? (
          <iframe key={ascopeKey} className={styles.toolFrame} src={ascopeUrl} title="AdvantageScope" allow="fullscreen; clipboard-read; clipboard-write" />
        ) : (
          <div className={styles.toolEmpty}>
            <i className="codicon codicon-graph-line" />
            <p>AdvantageScope shows live data from the simulator. Press F5 in VS Code (WPILib: Simulate Robot Code) to start it.</p>
            <button type="button" className={styles.vsButton} onClick={simulateAgain}>
              <i className="codicon codicon-debug-start" /> Simulate Robot Code
            </button>
          </div>
        );
      case 'docs':
        return (
          <div className={styles.docsPane}>
            <div className={styles.docsSearch}>
              <ApiSearch query={docsQuery} onPick={showDoc} selected={docsSelected} suggestions={lessonRefs} autoFocus={!docsUrl} />
            </div>
            <div className={styles.docsViewer}>
              {docsUrl ? (
                <ApiViewer url={docsUrl} onNavigate={setDocsUrl} />
              ) : (
                <p className={styles.muted}>Search, or right-click a word in your code and pick Look Up in API Docs (Ctrl+Shift+D).</p>
              )}
            </div>
          </div>
        );
      case 'pathplanner':
        return pathPlannerUrl ? (
          // Saves go through the workspace API to disk, where VS Code picks them up.
          <PathPlannerPane url={pathPlannerUrl} api={api} course={course} tree={tree} onSaved={() => refreshTree()} />
        ) : (
          <div className={styles.toolEmpty}>PathPlanner isn't available in the browser yet.</div>
        );
    }
  };

  return (
    <div className={styles.ide}>
      {restart && (
        <div className={clsx(styles.simEndedBanner, styles.restartBanner)} role="alert">
          <i className="codicon codicon-warning" />
          <span>
            The training server is restarting for {restart.reason} in {Math.max(0, Math.ceil((restart.at - now) / 1000))} s. Your work is being saved, and
            you'll be taken back to the knowledge base. Open the IDE again in a minute or two.
          </span>
        </div>
      )}
      <div className={styles.groups} ref={groupsRef}>
        <div className={styles.toolGroup} style={{ order: 0, flex: `${weight('code')} 1 0` }}>
          <div className={styles.toolBody}>
            <iframe
              className={styles.vscodeFrame}
              src={`${apiBase}${opened.editor}`}
              title="VS Code"
              allow="clipboard-read; clipboard-write; fullscreen"
            />
            {dragging && <div className={styles.dragShield} />}
          </div>
        </div>
        {/* Every open tool stays mounted (keeps its sockets alive), even when hidden on a narrow
            screen; CSS order places it, so reordering never remounts it. */}
        {layout.tools.map((id) => {
          const tool = toolById(id);
          const slot = visibleTools.indexOf(id);
          const visible = slot >= 0;
          const left = slot === 0 ? 'code' : visibleTools[slot - 1];
          return (
            <Fragment key={id}>
              {visible && (
                <Sash
                  direction="vertical"
                  order={2 * slot + 1}
                  onStart={() => startGroupDrag(left, id)}
                  onMove={(dx) => moveGroupSash(left, id, dx)}
                  onDragging={setDragging}
                  onReset={() => update((l) => ({ weights: { ...l.weights, [left]: DEFAULT_LAYOUT.weights[left] ?? 2, [id]: DEFAULT_LAYOUT.weights[id] ?? 2 } }))}
                />
              )}
              <div className={styles.toolGroup} hidden={!visible} style={{ order: 2 * slot + 2, flex: `${weight(id)} 1 0` }}>
                <div className={styles.tabBar}>
                  <div className={styles.tabScroll}>
                    <div className={clsx(styles.tab, styles.tabActive)} role="tab" aria-selected>
                      <span className={styles.tabLabel}>
                        <i className={`codicon codicon-${tool.icon}`} />
                        {tool.title}
                      </span>
                      <button type="button" className={styles.tabClose} aria-label={`Close ${tool.title}`} onClick={() => closeTool(id)}>
                        <i className="codicon codicon-close" />
                      </button>
                    </div>
                  </div>
                  <div className={styles.tabActions}>
                    {id === 'ascope' && (
                      <button type="button" title="Reload AdvantageScope" aria-label="Reload AdvantageScope" onClick={() => setAscopeKey((k) => k + 1)}>
                        <i className="codicon codicon-refresh" />
                      </button>
                    )}
                    {tool.popOut && (
                      <button type="button" title="Open in New Window" aria-label={`Open ${tool.title} in a new window`} onClick={() => popOut(id)}>
                        <i className="codicon codicon-link-external" />
                      </button>
                    )}
                  </div>
                </div>
                <div className={styles.toolBody}>
                  {simEnded && !simRunning && (id === 'ascope' || id === 'ds') && (
                    <div className={clsx(styles.simEndedBanner, simEnded === 'crashed' && styles.simEndedCrashed)} role="status">
                      <i className={`codicon codicon-${simEnded === 'crashed' ? 'error' : 'debug-stop'}`} />
                      <span>{simEnded === 'crashed' ? 'The robot program crashed (see the WPILib output in VS Code).' : 'The simulator stopped.'}</span>
                      <button type="button" onClick={simulateAgain}>
                        Simulate again
                      </button>
                    </div>
                  )}
                  {renderTool(id)}
                  {dragging && <div className={styles.dragShield} />}
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

