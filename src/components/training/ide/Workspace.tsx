import Link from '@docusaurus/Link';
import Editor, { type Monaco } from '@monaco-editor/react';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { entryName, loadApiIndex, urlOf, type ApiEntry } from '@site/src/components/apidocs';
import ApiSearch from '@site/src/components/apidocs/ApiSearch';
import ApiViewer from '@site/src/components/apidocs/ApiViewer';
import { Api, ApiError, useApiBase, type CourseInfo, type Diagnostic, type TreeEntry, type User, type WorkspaceStatus } from './api';
import DriverStation from './DriverStation';
import styles from './ide.module.css';

type Props = { course: string; lesson?: string; file?: string };
type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type ConsoleLine = { kind: 'out' | 'err' | 'info'; text: string };

const SAVE_DEBOUNCE_MS = 1000;
const MAX_CONSOLE_LINES = 2000;

function timeAgo(iso?: string): string {
  if (!iso) return '';
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return `${Math.round(s / 3600)} h ago`;
}

function FileTree({ tree, active, onOpen }: { tree: TreeEntry[]; active?: string; onOpen: (p: string) => void }) {
  // Collapse the long java package path so students see first/robot/Robot.java at a glance.
  const groups = useMemo(() => {
    const m = new Map<string, TreeEntry[]>();
    for (const e of tree) {
      const dir = e.path.includes('/') ? e.path.slice(0, e.path.lastIndexOf('/')) : '';
      m.set(dir, [...(m.get(dir) ?? []), e]);
    }
    return [...m.entries()].sort(([a], [b]) => {
      const rank = (d: string) => (d.startsWith('src/main/java') ? 0 : d.startsWith('src') ? 1 : 2);
      return rank(a) - rank(b) || a.localeCompare(b);
    });
  }, [tree]);
  return (
    <nav className={styles.tree} aria-label="Files">
      {groups.map(([dir, files]) => (
        <div key={dir}>
          <div className={styles.treeDir}>{dir.replace(/^src\/main\/java\//, '') || '/'}</div>
          {files.map((f) => (
            <button
              key={f.path}
              type="button"
              className={clsx(styles.treeFile, f.path === active && styles.treeActive)}
              onClick={() => onOpen(f.path)}
              title={f.writable ? f.path : `${f.path} (read-only)`}>
              {f.path.slice(f.path.lastIndexOf('/') + 1)}
              {!f.writable && <span className={styles.lock}>🔒</span>}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

export default function Workspace({ course, lesson, file }: Props): JSX.Element {
  const { api: apiBase, ascope } = useApiBase();
  const api = useMemo(() => new Api(apiBase), [apiBase]);

  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [courses, setCourses] = useState<CourseInfo[]>([]);
  const [repo, setRepo] = useState<string>();
  const [tree, setTree] = useState<TreeEntry[]>([]);
  const [tabs, setTabs] = useState<string[]>([]);
  const [active, setActive] = useState<string>();
  const [contents, setContents] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [status, setStatus] = useState<WorkspaceStatus>();
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [busy, setBusy] = useState<'build' | 'sim' | null>(null);
  const [simRunning, setSimRunning] = useState(false);
  const [error, setError] = useState<string>();
  const [resetLesson, setResetLesson] = useState(lesson ?? '');
  const [sideTab, setSideTab] = useState<'ds' | 'docs'>('ds');
  const [docsQuery, setDocsQuery] = useState('');
  const [docsUrl, setDocsUrl] = useState<string>();
  const [docsSelected, setDocsSelected] = useState<string>();
  const [lessonRefs, setLessonRefs] = useState<{ label: string; name: string }[]>([]);

  const monacoRef = useRef<Monaco | null>(null);
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const consoleRef = useRef<HTMLDivElement>(null);

  const courseInfo = courses.find((c) => c.id === course);

  // ---- API docs -----------------------------------------------------------------------------
  // This lesson's API references, written by `npm run training -- pages <course>`.
  useEffect(() => {
    if (!lesson) return;
    fetch(`/apirefs/${course}.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((all: Record<string, string[]>) =>
        setLessonRefs((all[lesson] ?? []).map((name) => ({ name, label: name.replace(/^\w+:/, '').replace('#', '.') }))),
      )
      .catch(() => undefined);
  }, [course, lesson]);

  const showDoc = useCallback((e: ApiEntry) => {
    setDocsUrl(urlOf(e));
    setDocsSelected(entryName(e));
    setSideTab('docs');
  }, []);

  /** "Look up in API docs" on the identifier under the cursor (no language server needed). */
  const lookUp = useCallback(
    async (word: string, qualifier?: string) => {
      setSideTab('docs');
      const index = await loadApiIndex().catch(() => undefined);
      const hit = index && ((qualifier && index.resolve(`${qualifier}.${word}`)) || (/^[A-Z]/.test(word) && index.resolve(word)));
      if (hit) {
        showDoc(hit);
        setDocsQuery('');
      } else setDocsQuery(qualifier ? `${qualifier}.${word}` : word);
    },
    [showDoc],
  );
  const lookUpRef = useRef(lookUp);
  lookUpRef.current = lookUp;
  const log = useCallback((kind: ConsoleLine['kind'], text: string) => {
    setConsoleLines((lines) => [...lines, { kind, text }].slice(-MAX_CONSOLE_LINES));
  }, []);

  // ---- session ------------------------------------------------------------------------------
  useEffect(() => {
    api.me().then((r) => setUser(r.user)).catch(() => {
      setUser(null);
      setError('Could not reach the training server. It may be down; ask a mentor.');
    });
    api.courses().then(setCourses).catch(() => undefined);
  }, [api]);

  const openFile = useCallback(
    async (path: string) => {
      setTabs((t) => (t.includes(path) ? t : [...t, path]));
      setActive(path);
      if (contents[path] === undefined) {
        const { content } = await api.read(course, path);
        setContents((c) => ({ ...c, [path]: content }));
      }
    },
    [api, course, contents],
  );

  // ---- open workspace -----------------------------------------------------------------------
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    log('info', `Opening your ${course} workspace…`);
    api
      .open(course)
      .then(async (r) => {
        if (cancelled) return;
        setRepo(r.repo);
        setTree(r.tree);
        setStatus(r.status);
        log('info', `Ready. Your code lives in github.com/${r.repo}`);
        const first =
          (file && r.tree.find((e) => e.path === file)?.path) ??
          r.tree.find((e) => e.path.endsWith('/Robot.java'))?.path ??
          r.tree.find((e) => e.writable)?.path;
        if (first) await openFile(first);
      })
      .catch((e: Error) => setError(`Could not open workspace: ${e.message}`));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, course]);

  // ---- console websocket --------------------------------------------------------------------
  useEffect(() => {
    if (!repo) return undefined;
    let ws: WebSocket | undefined;
    let closed = false;
    const connect = () => {
      ws = new WebSocket(api.wsUrl(`/api/workspaces/${course}/console`));
      ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'output') log(msg.stream === 'stderr' ? 'err' : 'out', msg.text);
        else if (msg.type === 'diagnostics') setDiagnostics(msg.diagnostics);
        else if (msg.type === 'status') {
          if (msg.state === 'sim-running' || msg.state === 'sim-starting') setSimRunning(true);
          if (msg.state === 'sim-stopped') {
            setSimRunning(false);
            log('info', 'Simulation stopped.');
          }
        } else if (msg.type === 'git') {
          if (msg.event === 'pulled') {
            log('info', 'Pulled new commits from GitHub (pushed from your laptop?). Reloading files…');
            setContents({});
            api.tree(course).then((r) => setTree(r.tree));
          }
          if (msg.event === 'conflict') log('err', `Your edits conflicted with a push; they were saved on branch ${msg.detail}.`);
          api.status(course).then(setStatus).catch(() => undefined);
        }
      };
      ws.onclose = () => {
        if (!closed) setTimeout(connect, 3000);
      };
    };
    connect();
    return () => {
      closed = true;
      ws?.close();
    };
  }, [api, course, repo, log]);

  // Keep the console scrolled to the bottom. (Not scrollIntoView: that also scrolls the page.)
  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [consoleLines]);

  // Reload any open file that was emptied by a pull.
  useEffect(() => {
    for (const t of tabs) {
      if (contents[t] === undefined) api.read(course, t).then(({ content }) => setContents((c) => ({ ...c, [t]: content }))).catch(() => undefined);
    }
  }, [api, course, tabs, contents]);

  // ---- editor markers -----------------------------------------------------------------------
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const model of monaco.editor.getModels()) {
      const path = model.uri.path.replace(/^\//, '');
      monaco.editor.setModelMarkers(
        model,
        'javac',
        diagnostics
          .filter((d) => d.file === path)
          .map((d) => ({
            startLineNumber: d.line,
            endLineNumber: d.line,
            startColumn: d.column,
            endColumn: d.column + 1,
            message: d.message,
            severity: d.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
          })),
      );
    }
  }, [diagnostics, contents]);

  // ---- saving -------------------------------------------------------------------------------
  const onChange = (path: string, value: string | undefined) => {
    if (value === undefined) return;
    setContents((c) => ({ ...c, [path]: value }));
    setSaveState('saving');
    clearTimeout(saveTimers.current[path]);
    saveTimers.current[path] = setTimeout(() => {
      api
        .write(course, path, value)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, SAVE_DEBOUNCE_MS);
  };

  const flushSaves = async () => {
    const pending = Object.entries(saveTimers.current);
    for (const [path, t] of pending) {
      clearTimeout(t);
      delete saveTimers.current[path];
      if (contents[path] !== undefined) await api.write(course, path, contents[path]);
    }
    setSaveState('saved');
  };

  // ---- actions ------------------------------------------------------------------------------
  const run = async (what: 'build' | 'sim') => {
    setBusy(what);
    setConsoleLines([]);
    try {
      await flushSaves();
      log('info', what === 'build' ? 'Building…' : 'Building and starting the simulator…');
      const r = what === 'build' ? await api.build(course) : await api.startSim(course);
      setDiagnostics(r.diagnostics);
      if (!r.ok) {
        log('err', `Build failed with ${r.diagnostics.length} error(s). Red squiggles show where.`);
        if (r.diagnostics[0]) await openFile(r.diagnostics[0].file);
      } else if (what === 'build') log('info', 'Build succeeded ✔');
      else log('info', 'Simulator starting. Use the Driver Station to enable the robot.');
      setStatus(await api.status(course));
    } catch (e) {
      log('err', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const stopSim = async () => {
    await api.stopSim(course).catch(() => undefined);
    setSimRunning(false);
  };

  const checkpoint = async () => {
    const message = window.prompt('Describe what you changed (this becomes your commit message):');
    if (message === null) return;
    await flushSaves();
    const r = await api.checkpoint(course, message || undefined);
    log('info', r.committed ? `Committed: "${message || 'Autosave'}"` : 'Nothing new to commit.');
    setStatus(await api.status(course));
  };

  const resetFile = async () => {
    if (!active || !resetLesson) return;
    const lessonTitle = resetLesson.replace(/^\d+-/, '').replace(/-/g, ' ');
    if (!window.confirm(`Replace ${active} with its version from the start of "${lessonTitle}"? Your current version stays in your git history.`)) return;
    try {
      const { content } = await api.reset(course, active, resetLesson);
      setContents((c) => ({ ...c, [active]: content }));
      log('info', `Reset ${active} to the start of ${lessonTitle}.`);
    } catch (e) {
      log('err', e instanceof ApiError && e.status === 500 ? `${active} doesn't exist at that lesson.` : (e as Error).message);
    }
  };

  // ---- render -------------------------------------------------------------------------------
  const returnTo = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/ide';
  if (error && user === null) return <div className={styles.center}>{error}</div>;
  if (user === undefined) return <div className={styles.center}>Loading…</div>;
  if (user === null) {
    const notMember = typeof window !== 'undefined' && window.location.search.includes('not-a-member');
    return (
      <div className={styles.center}>
        <h2>Sign in to code</h2>
        {notMember && (
          <p className={styles.warn}>
            That GitHub account isn't in the Team-190 organization yet. Ask a mentor to add you, then try again.
          </p>
        )}
        <p>Your code is saved to your own repository in the Team-190 GitHub organization.</p>
        <a className="button button--primary button--lg" href={api.loginUrl(returnTo)}>
          Sign in with GitHub
        </a>
      </div>
    );
  }

  const writable = tree.find((e) => e.path === active)?.writable ?? false;
  const saveLabel =
    saveState === 'saving'
      ? 'Saving…'
      : saveState === 'error'
        ? '⚠ Not saved. Check your connection.'
        : status?.lastCommit
          ? `Saved · committed ${timeAgo(status.lastCommit.date)}`
          : 'Saved';

  return (
    <div className={styles.ide}>
      <header className={styles.toolbar}>
        <strong>{courseInfo?.title ?? course}</strong>
        <button type="button" className="button button--sm button--primary" disabled={!!busy || !repo} onClick={() => run('build')}>
          {busy === 'build' ? 'Building…' : '🔨 Build'}
        </button>
        {simRunning ? (
          <button type="button" className="button button--sm button--danger" onClick={stopSim}>
            ■ Stop sim
          </button>
        ) : (
          <button type="button" className="button button--sm button--success" disabled={!!busy || !repo} onClick={() => run('sim')}>
            {busy === 'sim' ? 'Starting…' : '▶ Simulate'}
          </button>
        )}
        <button type="button" className="button button--sm button--secondary" disabled={!repo} onClick={checkpoint}>
          💾 Save checkpoint
        </button>
        {courseInfo && (
          <span className={styles.resetGroup}>
            <select value={resetLesson} onChange={(e) => setResetLesson(e.target.value)} aria-label="Lesson">
              <option value="">Reset file to lesson…</option>
              {courseInfo.lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.id.replace(/-/g, ' ')}
                </option>
              ))}
            </select>
            <button type="button" className="button button--sm button--outline button--secondary" disabled={!resetLesson || !active || !writable} onClick={resetFile}>
              Reset
            </button>
          </span>
        )}
        <span className={styles.spacer} />
        {simRunning && (
          // Our AdvantageScope Lite build reads `nt` and connects to this student's NT4 proxy
          // (platform/advantagescope-lite/nt-url-override.patch).
          <a
            className="button button--sm button--outline button--primary"
            href={`${ascope}/?nt=${encodeURIComponent(api.wsUrl(`/api/workspaces/${course}/nt`))}`}
            target="_blank"
            rel="noreferrer"
          >
            📈 AdvantageScope
          </a>
        )}
        {repo && (
          <a className={styles.muted} href={`https://github.com/${repo}`} target="_blank" rel="noreferrer">
            {repo}
          </a>
        )}
        <span className={styles.muted}>{user.login}</span>
      </header>

      {status?.conflictBranch && (
        <div className={styles.banner}>
          Your browser edits conflicted with commits pushed from another computer. Nothing was lost: they're on branch{' '}
          <a href={`https://github.com/${repo}/tree/${status.conflictBranch}`} target="_blank" rel="noreferrer">
            {status.conflictBranch}
          </a>
          . The editor now shows the pushed version. Ask a mentor if you need help merging.
          <button type="button" className="button button--sm button--link" onClick={() => api.dismissConflict(course).then(() => setStatus({ ...status, conflictBranch: undefined }))}>
            Dismiss
          </button>
        </div>
      )}

      <div className={clsx(styles.body, sideTab === 'docs' && styles.bodyDocs)}>
        <FileTree tree={tree} active={active} onOpen={openFile} />
        <section className={styles.editorCol}>
          <div className={styles.tabs} role="tablist">
            {tabs.map((t) => (
              <div key={t} role="tab" aria-selected={t === active} className={clsx(styles.tab, t === active && styles.tabActive)}>
                <button type="button" onClick={() => setActive(t)}>
                  {t.slice(t.lastIndexOf('/') + 1)}
                  {diagnostics.some((d) => d.file === t) && <span className={styles.errDot} />}
                </button>
                <button
                  type="button"
                  aria-label={`Close ${t}`}
                  onClick={() => {
                    const rest = tabs.filter((x) => x !== t);
                    setTabs(rest);
                    if (active === t) setActive(rest[rest.length - 1]);
                  }}>
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className={styles.editor}>
            {active && contents[active] !== undefined ? (
              <Editor
                path={active}
                value={contents[active]}
                language={active.endsWith('.java') ? 'java' : active.endsWith('.json') ? 'json' : active.endsWith('.gradle') ? 'groovy' : 'plaintext'}
                theme="vs-dark"
                onMount={(editor, monaco) => {
                  monacoRef.current = monaco;
                  editor.addAction({
                    id: 'frc190.lookUpApiDocs',
                    label: 'Look up in API docs',
                    keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyD],
                    contextMenuGroupId: 'navigation',
                    contextMenuOrder: 0,
                    run: (ed) => {
                      const model = ed.getModel();
                      const pos = ed.getPosition();
                      if (!model || !pos) return;
                      const word = model.getWordAtPosition(pos);
                      if (!word) return;
                      // `Foo.bar` → look bar up on Foo when Foo looks like a class name.
                      const before = model.getLineContent(pos.lineNumber).slice(0, word.startColumn - 1);
                      const qualifier = /([A-Z]\w*)\.$/.exec(before)?.[1];
                      void lookUpRef.current(word.word, qualifier);
                    },
                  });
                }}
                onChange={(v) => writable && onChange(active, v)}
                options={{ readOnly: !writable, minimap: { enabled: false }, fontSize: 14, tabSize: 2, scrollBeyondLastLine: false, automaticLayout: true }}
              />
            ) : (
              <div className={styles.center}>
                {repo ? 'Pick a file on the left.' : error ? <p className={styles.warn}>{error} Ask a mentor.</p> : 'Opening workspace…'}
              </div>
            )}
          </div>
          <div className={styles.statusBar}>
            <span>{saveLabel}</span>
            {status?.queuedBuilds ? <span>{status.queuedBuilds} build(s) queued ahead of you</span> : null}
            {!writable && active && <span>🔒 read-only (managed by the course)</span>}
          </div>
          <div ref={consoleRef} className={styles.console} aria-live="polite">
            {consoleLines.map((l, i) => (
              <pre key={i} className={clsx(l.kind === 'err' && styles.consoleErr, l.kind === 'info' && styles.consoleInfo)}>
                {l.text}
              </pre>
            ))}
          </div>
        </section>
        <aside className={clsx(styles.side, sideTab === 'docs' && styles.sideDocs)}>
          <div className={styles.sideTabs} role="tablist">
            <button type="button" role="tab" aria-selected={sideTab === 'ds'} className={clsx(sideTab === 'ds' && styles.sideTabActive)} onClick={() => setSideTab('ds')}>
              🎮 Driver Station
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'docs'}
              className={clsx(sideTab === 'docs' && styles.sideTabActive)}
              onClick={() => setSideTab('docs')}
              title="API docs (Ctrl/Cmd+Shift+D on a word in the editor)">
              📖 Docs
            </button>
          </div>
          {/* Kept mounted while hidden so its connection to the simulator stays open. */}
          <div hidden={sideTab !== 'ds'}>
            <DriverStation
              url={api.wsUrl(`/api/workspaces/${course}/halsim`)}
              running={simRunning}
              // The XRP's button and LED are DIO; on FRC robots DIO slots are unused noise.
              hiddenTypes={course === 'xrp' ? [] : ['DIO']}
            />
          </div>
          {sideTab === 'docs' && (
            <div className={styles.docsPane}>
              <div className={styles.docsSearch}>
                <ApiSearch query={docsQuery} onPick={showDoc} selected={docsSelected} suggestions={lessonRefs} autoFocus={!docsUrl} />
              </div>
              <div className={styles.docsViewer}>
                {docsUrl ? (
                  <ApiViewer url={docsUrl} onNavigate={setDocsUrl} />
                ) : (
                  <p className={styles.muted}>Search, or put the cursor on a word in your code and press Ctrl/Cmd+Shift+D.</p>
                )}
              </div>
            </div>
          )}
          {lesson && courseInfo && (
            <p className={styles.muted}>
              <Link to={`/${courseInfo.lessons.find((l) => l.id === lesson)?.doc ?? ''}`}>← Back to the lesson</Link>
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
