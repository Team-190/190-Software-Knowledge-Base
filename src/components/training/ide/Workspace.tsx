import Editor, { type Monaco } from '@monaco-editor/react';
import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import clsx from 'clsx';
import type { editor as MonacoEditor } from 'monaco-editor';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import '@vscode/codicons/dist/codicon.css';
import { entryName, loadApiIndex, urlOf, type ApiEntry } from '@site/src/components/apidocs';
import ApiSearch from '@site/src/components/apidocs/ApiSearch';
import ApiViewer from '@site/src/components/apidocs/ApiViewer';
import { Api, ApiError, useApiBase, versionLines, type CourseInfo, type ServerVersion, type Diagnostic, type ProjectInfo, type TreeEntry, type User, type WorkspaceStatus } from './api';
import DriverStation from './DriverStation';
import PathPlannerPane from './PathPlannerPane';
import styles from './ide.module.css';
import { DARK_MODERN_RULES, JAVA_LANG, registerJavaSyntax } from './javaSyntax';
import { useLayout, DEFAULT_LAYOUT, type SideView } from './layout';
import { JavaLsp, libraryLabel, modelPath, relPath, type LiveDiagnostic, type LspStatus } from './lsp';
import Explorer, { defaultExpanded, fileIcon } from './shell/Explorer';
import QuickInput, { type QuickItem } from './shell/QuickInput';
import Sash from './shell/Sash';
import { LessonsView, SearchView, WpilibView } from './shell/SideViews';
import { TOOLS, toolById, type ToolContext, type ToolId } from './tools';
import { NoNameWarning } from './Welcome';

/**
 * The training IDE. It is laid out like stock WPILib VS Code (Dark Modern theme): activity bar,
 * side bar, editor groups, bottom panel, status bar, command palette and the WPILib "W" button, so
 * students feel at home when they move to the real thing. Tools (Driver Station, AdvantageScope,
 * PathPlanner, API docs) open as editor groups beside the code.
 */

type Props = { course: string; lesson?: string; file?: string };
type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type ConsoleLine = { kind: 'out' | 'err' | 'info'; text: string };
type Quick =
  | { kind: 'commands' }
  | { kind: 'files' }
  | { kind: 'pick'; placeholder: string; items: QuickItem[] }
  | { kind: 'input'; placeholder: string; onSubmit: (text: string) => void };
type Toast = { id: string; kind: 'info' | 'warning' | 'error'; message: ReactNode; actions?: { label: string; run: () => void; primary?: boolean }[] };

const SAVE_DEBOUNCE_MS = 1000;
const MAX_CONSOLE_LINES = 2000;
const NARROW_PX = 1100;
/** What WPILib prints when robot code throws out of the main loop, just before the program exits. */
const ROBOT_CRASH = /The robot program quit unexpectedly|Unhandled exception/;
const MIN_GROUP_PX = 220;
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl+';

function timeAgo(iso?: string): string {
  if (!iso) return '';
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return `${Math.round(s / 3600)} h ago`;
}

function languageOf(path: string): string {
  if (path.endsWith('.java') || path.startsWith('jdt://')) return JAVA_LANG;
  if (path.endsWith('.json') || path.endsWith('.path') || path.endsWith('.auto') || path.endsWith('.traj') || path.endsWith('.chor')) return 'json';
  if (path.endsWith('.gradle')) return 'groovy';
  if (path.endsWith('.md')) return 'markdown';
  return 'plaintext';
}

/** A library class opened from go-to-definition (read-only, not in the workspace). */
const isLibrary = (path: string) => path.startsWith('jdt://');

/** File name shown on a tab. */
function tabName(path: string): string {
  return isLibrary(path) ? libraryLabel(path).name : path.slice(path.lastIndexOf('/') + 1);
}

/**
 * WPILib's real icons, copied from the 2026 WPILib VS Code extension (BSD-3-Clause, see
 * static/img/training/wpilib/LICENSE-wpilib.md). `color` is the editor-title button's icon
 * (resources/wpilib-icon.svg); `mono` is drawn the way VS Code draws an extension's activity-bar
 * icon: the shape as a mask, filled with the current text color.
 */
function WpilibLogo({ size = 16, mono = false }: { size?: number; mono?: boolean }): JSX.Element {
  const base = useBaseUrl('/img/training/wpilib/');
  if (mono) {
    const mask = `url(${base}wpilib-activity.png) center / contain no-repeat`;
    return <span aria-hidden className={clsx(styles.wLogo, styles.wLogoMono)} style={{ width: size, height: size, WebkitMask: mask, mask }} />;
  }
  return <img src={`${base}wpilib-icon.svg`} width={size} height={size} alt="" aria-hidden className={styles.wLogo} />;
}

/** Dark Modern, VS Code's default theme, on top of Monaco's vs-dark. */
function defineTheme(monaco: Monaco) {
  registerJavaSyntax(monaco);
  monaco.editor.defineTheme('dark-modern', {
    base: 'vs-dark',
    inherit: true,
    rules: DARK_MODERN_RULES,
    colors: {
      'editor.background': '#1F1F1F',
      'editor.foreground': '#CCCCCC',
      'editorLineNumber.foreground': '#6E7681',
      'editorLineNumber.activeForeground': '#CCCCCC',
      'editor.lineHighlightBorder': '#282828',
      'editorGutter.background': '#1F1F1F',
      'editorWidget.background': '#202020',
      'editorWidget.border': '#313131',
      'editorIndentGuide.background1': '#404040',
      'editorOverviewRuler.border': '#010409',
      'scrollbarSlider.background': '#79797966',
    },
  });
}

export default function Workspace({ course, lesson, file }: Props): JSX.Element {
  const { api: apiBase, ascope } = useApiBase();
  const { siteConfig } = useDocusaurusContext();
  const pathPlannerUrl = siteConfig.customFields?.pathPlannerUrl ? String(siteConfig.customFields.pathPlannerUrl) : undefined;
  const api = useMemo(() => new Api(apiBase), [apiBase]);
  const [layout, update] = useLayout(course);

  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [courses, setCourses] = useState<CourseInfo[]>([]);
  const [repo, setRepo] = useState<string>();
  const [tree, setTree] = useState<TreeEntry[]>([]);
  const [contents, setContents] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [status, setStatus] = useState<WorkspaceStatus>();
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [busy, setBusy] = useState<'build' | 'sim' | null>(null);
  const [simRunning, setSimRunning] = useState(false);
  /** How the last sim run ended, when it ended on its own: the tool panes say so instead of retrying forever. */
  const [simEnded, setSimEnded] = useState<'crashed' | 'exited' | null>(null);
  const simCrashSeen = useRef(false);
  const [error, setError] = useState<string>();
  /** Set when a mentor signed this person out from the server app (the console closes with 4401). */
  const [signedOut, setSignedOut] = useState(false);
  const [quick, setQuick] = useState<Quick | null>(null);
  const [dragging, setDragging] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [narrow, setNarrow] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [hiddenToasts, setHiddenToasts] = useState<string[]>([]);
  /** What the server runs (status bar, Help: About). */
  const [serverVersion, setServerVersion] = useState<ServerVersion>();
  /** The server announced a restart for an update: when it goes down (ms epoch), and why. */
  const [restart, setRestart] = useState<{ at: number; reason: string }>();
  const [now, setNow] = useState(() => Date.now());
  const [docsQuery, setDocsQuery] = useState('');
  const [docsUrl, setDocsUrl] = useState<string>();
  const [docsSelected, setDocsSelected] = useState<string>();
  const [lessonRefs, setLessonRefs] = useState<{ label: string; name: string }[]>([]);
  const [ascopeSeen, setAscopeSeen] = useState(false);
  const [ascopeKey, setAscopeKey] = useState(0);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  /** What the server said when the project opened: a course or a team repo, its branch, IntelliSense. */
  const [opened, setOpened] = useState<{ kind: 'course' | 'team'; branch: string; title?: string; lsp: boolean }>();
  const [monacoReady, setMonacoReady] = useState(false);
  const [lspStatus, setLspStatus] = useState<LspStatus>();
  const [liveDiagnostics, setLiveDiagnostics] = useState<LiveDiagnostic[]>([]);
  const history = useHistory();

  const monacoRef = useRef<Monaco | null>(null);
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const pendingReveal = useRef<{ path: string; line: number; column: number } | null>(null);
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const consoleRef = useRef<HTMLDivElement>(null);
  const groupsRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ a: number; b: number; px: number; side: number; panel: number }>({ a: 0, b: 0, px: 0, side: 0, panel: 0 });
  const searchCache = useRef<Record<string, string> | null>(null);
  const lspRef = useRef<JavaLsp | null>(null);
  const treeRef = useRef<TreeEntry[]>([]);
  const contentsRef = useRef<Record<string, string>>({});

  const courseInfo = courses.find((c) => c.id === course);
  const isTeam = opened?.kind === 'team';
  treeRef.current = tree;
  contentsRef.current = contents;
  const { tabs, active } = layout;
  const writable = tree.find((e) => e.path === active)?.writable ?? false;
  const toolCtx: ToolContext = { hasPaths: tree.some((e) => e.path.startsWith('src/main/deploy/pathplanner/')), pathPlannerUrl };
  const toolCtxRef = useRef(toolCtx);
  toolCtxRef.current = toolCtx;
  const openToolRef = useRef<(id: ToolId, how?: 'manual' | 'auto') => void>(() => undefined);
  const ascopeUrl = `${ascope}/?nt=${encodeURIComponent(api.wsUrl(`/api/workspaces/${course}/nt`))}`;

  const log = useCallback((kind: ConsoleLine['kind'], text: string) => {
    setConsoleLines((lines) => [...lines, { kind, text }].slice(-MAX_CONSOLE_LINES));
  }, []);
  const toast = useCallback((t: Omit<Toast, 'id'> & { id?: string }) => {
    const id = t.id ?? String(Date.now() + Math.random());
    setToasts((all) => [...all.filter((x) => x.id !== id), { ...t, id }]);
    setHiddenToasts((h) => h.filter((x) => x !== id));
    if (t.kind === 'info' && !t.actions) setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), 6000);
  }, []);

  // ---- tools --------------------------------------------------------------------------------
  /** Opens a tool pane. 'auto' respects the student having closed it before; 'manual' resets that. */
  const openTool = useCallback(
    (id: ToolId, how: 'manual' | 'auto' = 'manual') =>
      update((l) => {
        if (how === 'auto' && l.dismissed.includes(id)) return {};
        return {
          tools: l.tools.includes(id) ? (narrow ? [...l.tools.filter((t) => t !== id), id] : l.tools) : [...l.tools, id],
          dismissed: how === 'manual' ? l.dismissed.filter((t) => t !== id) : l.dismissed,
        };
      }),
    [update, narrow],
  );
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

  /** "Look up in API docs" on the identifier under the cursor (no language server needed). */
  const lookUpAtCursor = useCallback(async () => {
    openTool('docs');
    const ed = editorRef.current;
    const model = ed?.getModel();
    const pos = ed?.getPosition();
    const word = model && pos ? model.getWordAtPosition(pos) : null;
    if (!model || !pos || !word) return;
    const before = model.getLineContent(pos.lineNumber).slice(0, word.startColumn - 1);
    const qualifier = /([A-Z]\w*)\.$/.exec(before)?.[1];
    const index = await loadApiIndex().catch(() => undefined);
    const hit = index && ((qualifier && index.resolve(`${qualifier}.${word.word}`)) || (/^[A-Z]/.test(word.word) && index.resolve(word.word)));
    if (hit) {
      showDoc(hit);
      setDocsQuery('');
    } else setDocsQuery(qualifier ? `${qualifier}.${word.word}` : word.word);
  }, [openTool, showDoc]);

  // ---- session ------------------------------------------------------------------------------
  useEffect(() => {
    api.me().then((r) => setUser(r.user)).catch(() => {
      setUser(null);
      setError('Could not reach the training server. It may be down; ask a mentor.');
    });
    api.courses().then(setCourses).catch(() => undefined);
  }, [api]);

  useEffect(() => {
    if (user) api.projects().then(setProjects).catch(() => undefined);
  }, [api, user]);

  const openFile = useCallback(
    async (path: string, line?: number, column?: number) => {
      update((l) => ({ tabs: l.tabs.includes(path) ? l.tabs : [...l.tabs, path], active: path }));
      // A PathPlanner path or auto: open PathPlanner beside it (the JSON stays in the editor).
      if (/^src\/main\/deploy\/pathplanner\/.+\.(path|auto)$/.test(path) && toolById('pathplanner').available(toolCtxRef.current)) {
        openToolRef.current('pathplanner', 'auto');
      }
      if (line) pendingReveal.current = { path, line, column: column ?? 1 };
      if (contents[path] === undefined) {
        // A library class: the language server already made its (decompiled/attached) source.
        const content = isLibrary(path)
          ? (monacoRef.current?.editor.getModel(monacoRef.current.Uri.parse(path))?.getValue() ?? '')
          : (await api.read(course, path)).content;
        setContents((c) => ({ ...c, [path]: content }));
      } else if (line && editorRef.current && active === path) {
        editorRef.current.revealLineInCenter(line);
        editorRef.current.setPosition({ lineNumber: line, column: column ?? 1 });
        editorRef.current.focus();
        pendingReveal.current = null;
      }
    },
    [api, course, contents, update, active],
  );

  const closeTab = (path: string) =>
    update((l) => {
      const rest = l.tabs.filter((x) => x !== path);
      return { tabs: rest, active: l.active === path ? rest[rest.length - 1] : l.active };
    });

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
        setOpened({ kind: r.kind ?? 'course', branch: r.branch ?? 'main', title: r.title, lsp: r.lsp ?? false });
        log(
          'info',
          r.kind === 'team'
            ? `Ready. You're on your own branch ${r.branch} of github.com/${r.repo}; main is never changed.`
            : `Ready. Your code lives in github.com/${r.repo}`,
        );
        const exists = (p?: string) => Boolean(p && r.tree.some((e) => e.path === p));
        // Restore the saved tabs (dropping files that are gone), or start on Robot.java.
        update((l) => {
          const kept = l.tabs.filter(exists);
          return { tabs: kept, active: exists(l.active) ? l.active : kept[0], expanded: l.expanded.length ? l.expanded : defaultExpanded(r.tree) };
        });
        const first =
          (file && r.tree.find((e) => e.path === file)?.path) ??
          (exists(layout.active) ? layout.active : undefined) ??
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
      // Events sent before this socket connected (e.g. a toolchain-update PR the server found just
      // after /open answered, or anything during a reconnect) never reach it: re-read the status.
      ws.onopen = () => void api.status(course).then(setStatus).catch(() => undefined);
      ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'output') {
          log(msg.stream === 'stderr' ? 'err' : 'out', msg.text);
          if (ROBOT_CRASH.test(msg.text)) simCrashSeen.current = true;
        } else if (msg.type === 'diagnostics') setDiagnostics(msg.diagnostics);
        else if (msg.type === 'server' && msg.event === 'restarting') {
          setRestart({ at: Date.now() + (Number(msg.seconds) || 0) * 1000, reason: String(msg.reason ?? 'an update') });
        }
        else if (msg.type === 'status') {
          if (msg.state === 'sim-starting') {
            simCrashSeen.current = false;
            setSimEnded(null);
          }
          if (msg.state === 'sim-running' || msg.state === 'sim-starting') setSimRunning(true);
          if (msg.state === 'sim-stopped') {
            setSimRunning(false);
            if (simCrashSeen.current) {
              setSimEnded('crashed');
              log('err', 'The robot program crashed, so the simulator stopped. Scroll up to the first "Unhandled exception": it names the line that failed.');
              update({ panelOpen: true, panelTab: 'output' });
            } else {
              setSimEnded('exited');
              log('info', 'Simulation stopped.');
            }
          }
        } else if (msg.type === 'git') {
          if (msg.event === 'pulled') {
            log('info', 'Pulled new commits from GitHub. Reloading files…');
            setContents({});
            searchCache.current = null;
            api.tree(course).then((r) => {
              setTree(r.tree);
              lspRef.current?.filesChanged(r.tree.filter((e) => e.path.endsWith('.java')).map((e) => ({ path: e.path, type: 'changed' as const })));
            });
          }
          if (msg.event === 'conflict') log('err', `Your edits conflicted with a push; they were saved on branch ${msg.detail}.`);
          api.status(course).then(setStatus).catch(() => undefined);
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
  }, [api, course, repo, log]);

  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [consoleLines, layout.panelTab, layout.panelOpen]);

  // Reload any open file that was emptied by a pull.
  useEffect(() => {
    for (const t of tabs) {
      if (contents[t] === undefined && tree.some((e) => e.path === t)) {
        api.read(course, t).then(({ content }) => setContents((c) => ({ ...c, [t]: content }))).catch(() => undefined);
      }
    }
  }, [api, course, tabs, contents, tree]);

  // Jump to a line once its file has loaded (Problems, Search).
  useEffect(() => {
    const p = pendingReveal.current;
    const ed = editorRef.current;
    if (!p || !ed || p.path !== active || contents[active] === undefined) return;
    const t = setTimeout(() => {
      ed.revealLineInCenter(p.line);
      ed.setPosition({ lineNumber: p.line, column: p.column });
      ed.focus();
      pendingReveal.current = null;
    }, 50);
    return () => clearTimeout(t);
  }, [active, contents]);

  // ---- editor markers -----------------------------------------------------------------------
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const model of monaco.editor.getModels()) {
      const path = relPath(model.uri.toString(true));
      if (!path) continue;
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
    if (searchCache.current && path in searchCache.current) searchCache.current[path] = value;
    setSaveState('saving');
    clearTimeout(saveTimers.current[path]);
    saveTimers.current[path] = setTimeout(() => {
      api
        .write(course, path, value)
        .then(() => {
          setSaveState('saved');
          lspRef.current?.didSave(path);
        })
        .catch(() => setSaveState('error'));
    }, SAVE_DEBOUNCE_MS);
  };

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const openFileRef = useRef(openFile);
  openFileRef.current = openFile;

  // ---- Java IntelliSense (JDT LS on the server, lsp.ts) --------------------------------------
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!repo || !monacoReady || !monaco || !opened?.lsp) return undefined;
    const lsp = new JavaLsp(api.wsUrl(`/api/workspaces/${course}/lsp`), monaco, {
      onStatus: setLspStatus,
      onDiagnostics: setLiveDiagnostics,
      open: ({ path, line, column }) => void openFileRef.current(path, line, column),
      readFile: async (path) => contentsRef.current[path] ?? (await api.read(course, path).then((r) => r.content).catch(() => undefined)),
      onEdited: (path, text) => onChangeRef.current(path, text),
      isWritable: (path) => treeRef.current.find((e) => e.path === path)?.writable ?? false,
    });
    lspRef.current = lsp;
    lsp.start();
    return () => {
      lsp.dispose();
      lspRef.current = null;
      setLspStatus(undefined);
      setLiveDiagnostics([]);
    };
  }, [api, course, repo, monacoReady, opened?.lsp]);

  const flushSaves = async () => {
    for (const [path, t] of Object.entries(saveTimers.current)) {
      clearTimeout(t);
      delete saveTimers.current[path];
      if (contents[path] !== undefined) await api.write(course, path, contents[path]);
    }
    setSaveState('saved');
  };

  // ---- back to the knowledge base --------------------------------------------------------------
  /** The lesson page this IDE was opened for, or the site home. */
  const lessonDoc = lesson && courseInfo && !isTeam ? courseInfo.lessons.find((l) => l.id === lesson)?.doc : undefined;
  const backHref = lessonDoc ? `/${lessonDoc}` : '/';
  const backLabel = lessonDoc ? 'Back to the lesson' : 'Back to frc190code.com';
  /** Saves edits still waiting on the save debounce, then leaves. Stays put if saving fails. */
  const goBack = async () => {
    try {
      await flushSaves();
    } catch (e) {
      toast({ kind: 'error', message: `Not saved, so staying here: ${(e as Error).message}` });
      return;
    }
    window.location.href = backHref;
  };

  useEffect(() => {
    api.version().then(setServerVersion).catch(() => undefined);
  }, [api]);

  // An update restart: save now, count down, then go back to the knowledge base. Students open the
  // IDE again themselves once the server is back. Leaves even if saving fails: the server commits
  // whatever reached it before it goes down.
  const leaveForRestart = useRef<() => Promise<void>>(async () => undefined);
  leaveForRestart.current = async () => {
    try {
      await flushSaves();
    } catch {
      // the server's own shutdown save covers what it already has
    }
  };
  useEffect(() => {
    if (!restart) return undefined;
    void leaveForRestart.current();
    const tick = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= restart.at) {
        clearInterval(tick);
        void leaveForRestart.current().finally(() => {
          window.location.href = backHref;
        });
      }
    }, 250);
    return () => clearInterval(tick);
  }, [restart, backHref]);

  const loadAllForSearch = useCallback(async () => {
    if (searchCache.current) return searchCache.current;
    const files = tree.filter((e) => e.path.startsWith('src/') && /\.(java|json|md|txt)$/.test(e.path) && !e.path.includes('/deploy/'));
    const out: Record<string, string> = {};
    await Promise.all(
      files.map(async (f) => {
        out[f.path] = contents[f.path] ?? (await api.read(course, f.path).then((r) => r.content).catch(() => ''));
      }),
    );
    searchCache.current = out;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, course, tree]);

  // ---- actions ------------------------------------------------------------------------------
  const run = async (what: 'build' | 'sim') => {
    if (busy || !repo) return;
    setBusy(what);
    setConsoleLines([]);
    update({ panelOpen: true, panelTab: 'output' });
    try {
      await flushSaves();
      log('info', what === 'build' ? '> Task :compileJava (Build Robot Code)' : '> Task :simulateJava (Simulate Robot Code)');
      const r = what === 'build' ? await api.build(course) : await api.startSim(course);
      setDiagnostics(r.diagnostics);
      if (!r.ok) {
        const n = r.diagnostics.filter((d) => d.severity === 'error').length;
        log('err', `BUILD FAILED: ${n} error(s). See the Problems tab; red squiggles show where.`);
        update({ panelTab: 'problems' });
        if (r.diagnostics[0]) await openFile(r.diagnostics[0].file, r.diagnostics[0].line, r.diagnostics[0].column);
      } else if (what === 'build') log('info', 'BUILD SUCCESSFUL');
      else log('info', 'Simulator starting. Use the Driver Station to enable the robot.');
      setStatus(await api.status(course));
    } catch (e) {
      log('err', (e as Error).message);
    } finally {
      setBusy(null);
      void syncGeneratedFiles();
    }
  };

  /**
   * Gradle writes files the editor didn't (gversion's BuildConstants.java, which team repos
   * gitignore): show them in the tree and tell the language server, which doesn't watch the disk,
   * or what uses them stays red.
   */
  const syncGeneratedFiles = async () => {
    const before = new Set(tree.map((e) => e.path));
    const r = await api.tree(course).catch(() => undefined);
    if (!r) return;
    const after = new Set(r.tree.map((e) => e.path));
    const changes = [
      ...r.tree.filter((e) => !before.has(e.path)).map((e) => ({ path: e.path, type: 'created' as const })),
      ...tree.filter((e) => !after.has(e.path)).map((e) => ({ path: e.path, type: 'deleted' as const })),
    ].filter((c) => c.path.endsWith('.java'));
    setTree(r.tree);
    if (changes.length) lspRef.current?.filesChanged(changes);
  };

  const stopSim = async () => {
    await api.stopSim(course).catch(() => undefined);
    setSimRunning(false);
    setSimEnded(null);
  };

  const checkpoint = () =>
    setQuick({
      kind: 'input',
      placeholder: 'Message (describe what you changed; press Enter to commit)',
      onSubmit: async (message) => {
        await flushSaves();
        const r = await api.checkpoint(course, message || undefined);
        toast({ kind: 'info', message: r.committed ? `Committed: "${message || 'Autosave'}"` : 'Nothing new to commit.' });
        setStatus(await api.status(course));
      },
    });

  const resetFile = async (lessonId: string) => {
    if (!active) return;
    const lessonTitle = lessonId.replace(/^\d+-/, '').replace(/-/g, ' ');
    if (!window.confirm(`Replace ${active} with its version from the start of "${lessonTitle}"? Your current version stays in your git history.`)) return;
    try {
      const { content } = await api.reset(course, active, lessonId);
      setContents((c) => ({ ...c, [active]: content }));
      toast({ kind: 'info', message: `Reset ${active.slice(active.lastIndexOf('/') + 1)} to the start of ${lessonTitle}.` });
    } catch (e) {
      toast({ kind: 'error', message: e instanceof ApiError && e.status === 500 ? `${active} doesn't exist at that lesson.` : (e as Error).message });
    }
  };

  const applyToolchainUpdate = async () => {
    try {
      await flushSaves();
      await api.applyToolchainUpdate(course);
      toast({ kind: 'info', message: 'Toolchain updated. Build to check that everything still compiles.' });
      setContents({});
      searchCache.current = null;
      setTree((await api.tree(course)).tree);
      setStatus(await api.status(course));
    } catch (e) {
      toast({ kind: 'error', message: `Could not apply the update: ${(e as Error).message} Ask a mentor.` });
    }
  };

  const setSideView = (v: SideView) => update((l) => ({ sideView: l.sideView === v ? null : v }));
  const showPanel = (tab: 'problems' | 'output') => update({ panelOpen: true, panelTab: tab });

  // ---- commands (command palette, W button) -------------------------------------------------
  const startToolPick = () =>
    setQuick({
      kind: 'pick',
      placeholder: 'Select a tool to start',
      items: TOOLS.filter((t) => t.available(toolCtx)).map((t) => ({ id: t.id, label: t.title, detail: t.description, icon: t.icon, run: () => openTool(t.id) })),
    });
  const resetPick = () =>
    setQuick({
      kind: 'pick',
      placeholder: active ? `Reset ${active.slice(active.lastIndexOf('/') + 1)} to the start of which lesson?` : 'Open a file first',
      items: active && writable ? (courseInfo?.lessons ?? []).map((l) => ({ id: l.id, label: l.id.replace(/-/g, ' '), icon: 'mortar-board', run: () => void resetFile(l.id) })) : [],
    });

  /** Switches to another project (File → Open Recent): its own repo, layout and tabs. */
  const switchProject = async (id: string | null) => {
    await flushSaves().catch(() => undefined);
    history.push(id ? `/ide?course=${encodeURIComponent(id)}` : '/ide');
  };
  const projectItems = (): QuickItem[] =>
    [...projects]
      .filter((p) => p.id !== course)
      .sort((a, b) => Number(b.opened) - Number(a.opened))
      .map((p) => ({
        id: p.id,
        label: p.title,
        detail: [p.opened ? 'recent' : '', p.kind === 'team' ? `${p.repo} · your branch ${p.branch}` : `training · ${p.lessons ?? 0} lessons`].filter(Boolean).join(' · '),
        icon: p.kind === 'team' ? 'repo' : 'mortar-board',
        run: () => void switchProject(p.id),
      }));
  const openProjectPick = () => setQuick({ kind: 'pick', placeholder: 'Select a project to open (training tracks and the team\'s robot code)', items: projectItems() });

  const commands: QuickItem[] = [
    { id: 'build', label: 'WPILib: Build Robot Code', icon: 'tools', run: () => void run('build') },
    simRunning
      ? { id: 'stop', label: 'WPILib: Stop Simulation', icon: 'debug-stop', keybinding: 'Shift+F5', run: () => void stopSim() }
      : { id: 'sim', label: 'WPILib: Simulate Robot Code', icon: 'debug-start', keybinding: 'F5', run: () => void run('sim') },
    { id: 'tool', label: 'WPILib: Start Tool', icon: 'tools', run: startToolPick },
    ...TOOLS.filter((t) => t.available(toolCtx)).map((t) => ({ id: `tool-${t.id}`, label: `WPILib: Open ${t.title}`, icon: t.icon, run: () => openTool(t.id) })),
    { id: 'lookup', label: 'WPILib: Look Up in API Docs', icon: 'book', keybinding: `${MOD}Shift+D`, run: () => void lookUpAtCursor() },
    ...(isTeam ? [] : [{ id: 'reset', label: 'WPILib: Reset File to Lesson Start…', icon: 'discard', run: resetPick }]),
    { id: 'open-recent', label: 'File: Open Recent…', icon: 'history', keybinding: `${MOD}R`, run: openProjectPick },
    { id: 'open-folder', label: 'File: Open Folder…', icon: 'folder-opened', run: openProjectPick },
    { id: 'close-folder', label: 'File: Close Folder', icon: 'close', run: () => void switchProject(null) },
    { id: 'commit', label: 'Git: Commit (Save Checkpoint)', icon: 'git-commit', run: checkpoint },
    ...(status?.toolchainUpdate ? [{ id: 'toolchain', label: 'WPILib: Apply Toolchain Update', icon: 'cloud-download', run: () => void applyToolchainUpdate() }] : []),
    { id: 'files', label: 'Go to File…', icon: 'go-to-file', keybinding: `${MOD}P`, run: () => setQuick({ kind: 'files' }) },
    { id: 'explorer', label: 'View: Show Explorer', icon: 'files', keybinding: `${MOD}Shift+E`, run: () => update({ sideView: 'explorer' }) },
    { id: 'search', label: 'View: Show Search', icon: 'search', keybinding: `${MOD}Shift+F`, run: () => update({ sideView: 'search' }) },
    { id: 'wpilib', label: 'View: Show WPILib', icon: 'tools', run: () => update({ sideView: 'wpilib' }) },
    ...(isTeam ? [] : [{ id: 'lessons', label: 'View: Show Lessons', icon: 'mortar-board', run: () => update({ sideView: 'lessons' as SideView }) }]),
    { id: 'sidebar', label: 'View: Toggle Primary Side Bar Visibility', icon: 'layout-sidebar-left', keybinding: `${MOD}B`, run: () => update((l) => ({ sideView: l.sideView ? null : 'explorer' })) },
    { id: 'panel', label: 'View: Toggle Panel Visibility', icon: 'layout-panel', keybinding: `${MOD}J`, run: () => update((l) => ({ panelOpen: !l.panelOpen })) },
    { id: 'problems', label: 'View: Focus Problems', icon: 'warning', keybinding: `${MOD}Shift+M`, run: () => showPanel('problems') },
    { id: 'output', label: 'View: Focus Output', icon: 'output', run: () => showPanel('output') },
    { id: 'layout', label: 'View: Reset Layout', icon: 'layout', run: () => update({ ...DEFAULT_LAYOUT, tabs: layout.tabs, active: layout.active, expanded: layout.expanded }) },
    ...(lesson && courseInfo && !isTeam
      ? [{ id: 'lesson', label: 'Help: Open This Lesson', icon: 'mortar-board', run: () => window.open(`/${courseInfo.lessons.find((l) => l.id === lesson)?.doc ?? ''}`, '_blank') }]
      : []),
    ...(repo ? [{ id: 'github', label: 'Git: Open Repository on GitHub', icon: 'github', run: () => window.open(`https://github.com/${repo}`, '_blank', 'noopener') }] : []),
    { id: 'site', label: `Help: ${backLabel}`, icon: 'home', run: () => void goBack() },
    {
      id: 'about',
      label: 'Help: About',
      icon: 'info',
      run: () =>
        toast({
          kind: 'info',
          message: (
            <>
              FRC 190 Training IDE, laid out like WPILib VS Code. Editor: Monaco (MIT). Icons:{' '}
              <a href="https://github.com/microsoft/vscode-codicons" target="_blank" rel="noreferrer">
                Codicons
              </a>{' '}
              by Microsoft (CC BY 4.0).
              {serverVersion && versionLines(serverVersion).map((l) => <div key={l}>{l}</div>)}
            </>
          ),
        }),
    },
  ];
  const fileItems: QuickItem[] = tree.map((e) => ({
    id: e.path,
    label: e.path.slice(e.path.lastIndexOf('/') + 1),
    detail: e.path.slice(0, e.path.lastIndexOf('/')),
    icon: fileIcon(e.path).icon,
    run: () => void openFile(e.path),
  }));
  const wpilibItems = commands.filter((c) => c.label.startsWith('WPILib:'));

  // ---- keyboard (VS Code's default keybindings; capture phase so Monaco doesn't eat them) ------
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e: KeyboardEvent) => {
    const mod = isMac ? e.metaKey : e.ctrlKey;
    const k = e.key.toLowerCase();
    const take = (fn: () => void) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    };
    if (e.key === 'F1' || (mod && e.shiftKey && k === 'p')) take(() => setQuick({ kind: 'commands' }));
    else if (mod && !e.shiftKey && k === 'p') take(() => setQuick({ kind: 'files' }));
    else if (mod && !e.shiftKey && k === 'r') take(openProjectPick);
    else if (mod && !e.shiftKey && k === 'b') take(() => update((l) => ({ sideView: l.sideView ? null : 'explorer' })));
    else if (mod && !e.shiftKey && k === 'j') take(() => update((l) => ({ panelOpen: !l.panelOpen })));
    else if (mod && e.shiftKey && k === 'e') take(() => update({ sideView: 'explorer' }));
    else if (mod && e.shiftKey && k === 'f') take(() => update({ sideView: 'search' }));
    else if (mod && e.shiftKey && k === 'm') take(() => showPanel('problems'));
    else if (mod && e.shiftKey && k === 'd') take(() => void lookUpAtCursor());
    else if (e.key === 'F5' && e.shiftKey) take(() => void stopSim());
    else if (e.key === 'F5' && !mod) take(() => void run('sim'));
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, []);

  // ---- toasts from server state -------------------------------------------------------------
  const allToasts: Toast[] = [
    ...(status?.conflictBranch
      ? [
          {
            id: 'conflict',
            kind: 'warning' as const,
            message: (
              <>
                Your browser edits conflicted with commits pushed from another computer. Nothing was lost: they're on branch{' '}
                <a href={`https://github.com/${repo}/tree/${status.conflictBranch}`} target="_blank" rel="noreferrer">
                  {status.conflictBranch}
                </a>
                . The editor shows the pushed version. Ask a mentor if you need help merging.
              </>
            ),
            actions: [{ label: 'Dismiss', run: () => void api.dismissConflict(course).then(() => setStatus({ ...status, conflictBranch: undefined })) }],
          },
        ]
      : []),
    ...(restart
      ? [
          {
            id: 'server-restart',
            kind: 'warning' as const,
            message: `The training server is restarting for ${restart.reason} in ${Math.max(0, Math.ceil((restart.at - now) / 1000))} s. Your work is being saved, and you'll be taken back to the knowledge base. Open the IDE again in a minute or two.`,
          },
        ]
      : []),
    ...(status?.toolchainUpdate
      ? [
          {
            id: 'toolchain',
            kind: 'info' as const,
            message: `A toolchain update is ready for your project (${status.toolchainUpdate.title.replace(/^Update toolchain:?\s*/, '')}). It changes only build files.`,
            actions: [
              { label: 'Apply', primary: true, run: () => void applyToolchainUpdate() },
              { label: 'What changes?', run: () => window.open(status.toolchainUpdate!.url, '_blank', 'noopener') },
            ],
          },
        ]
      : []),
    ...toasts,
  ].filter((t) => !hiddenToasts.includes(t.id));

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

  // ---- render: editor groups ----------------------------------------------------------------
  const visibleTools = narrow ? layout.tools.slice(-1) : layout.tools;
  const groupIds = ['code', ...visibleTools];
  const weight = (id: string) => layout.weights[id] ?? 2;

  const startGroupDrag = (left: string, right: string) => {
    const width = groupsRef.current?.clientWidth ?? 1000;
    const total = groupIds.reduce((s, id) => s + weight(id), 0);
    dragStart.current = { ...dragStart.current, a: weight(left), b: weight(right), px: width / total };
  };
  const moveGroupSash = (left: string, right: string, dx: number) => {
    const { a, b, px } = dragStart.current;
    const min = MIN_GROUP_PX / px;
    const na = Math.min(Math.max(a + dx / px, min), a + b - min);
    update((l) => ({ weights: { ...l.weights, [left]: na, [right]: a + b - na } }));
  };

  // Live problems from the language server, plus build (javac) errors it doesn't already show.
  const problems: (Diagnostic & { source: string })[] = [
    ...liveDiagnostics.map((d) => ({ ...d, source: 'Java' })),
    ...diagnostics
      .filter((d) => !liveDiagnostics.some((l) => l.file === d.file && l.line === d.line && l.severity === d.severity))
      .map((d) => ({ ...d, source: 'javac' })),
  ];
  const errors = problems.filter((d) => d.severity === 'error').length;
  const warnings = problems.length - errors;
  const saveLabel =
    saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Not saved: check your connection' : status?.lastCommit ? `Committed ${timeAgo(status.lastCommit.date)}` : 'Saved';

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
            <p>AdvantageScope shows live data from the simulator.</p>
            <button type="button" className={styles.vsButton} disabled={!!busy || !repo} onClick={() => void run('sim')}>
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
                <p className={styles.muted}>Search, or put the cursor on a word in your code and press {MOD}Shift+D.</p>
              )}
            </div>
          </div>
        );
      case 'pathplanner':
        return pathPlannerUrl ? (
          <PathPlannerPane
            url={pathPlannerUrl}
            api={api}
            course={course}
            tree={tree}
            onSaved={(path, content) => {
              setSaveState('saved');
              if (content === null) {
                setTree((t) => t.filter((e) => e.path !== path));
                closeTab(path);
              } else {
                setTree((t) => (t.some((e) => e.path === path) ? t : [...t, { path, writable: true }].sort((a, b) => a.path.localeCompare(b.path))));
                setContents((c) => (path in c ? { ...c, [path]: content } : c));
              }
            }}
          />
        ) : (
          <div className={styles.toolEmpty}>PathPlanner isn't available in the browser yet.</div>
        );
    }
  };

  const activeTab = active && contents[active] !== undefined ? active : undefined;
  const crumbs = !active ? [] : isLibrary(active) ? (({ jar, pkg, name }) => [jar, ...pkg.split('/').filter(Boolean), name])(libraryLabel(active)) : active.split('/');
  const folderName = repo?.split('/')[1] ?? course;
  const readOnlyWhy = active && isLibrary(active)
    ? 'Library source (read-only).'
    : isTeam
      ? "This file is part of the robot's build setup (read-only in the browser)."
      : 'This file is managed by the course (read-only).';

  return (
    <div className={clsx(styles.ide, simRunning && styles.ideDebugging)}>
      {/* ---- title bar ---- */}
      <header className={styles.titleBar}>
        <button
          type="button"
          className={styles.titleIcon}
          title="Application Menu"
          aria-label="Application menu"
          onClick={() =>
            setQuick({
              kind: 'pick',
              placeholder: 'Application menu',
              items: [
                { id: 'm-open', label: 'File: Open Recent…', detail: 'switch to another training track or the team\'s robot code', icon: 'history', keybinding: `${MOD}R`, run: openProjectPick },
                { id: 'm-close', label: 'File: Close Folder', icon: 'close', run: () => void switchProject(null) },
                { id: 'm-palette', label: 'View: Command Palette…', icon: 'terminal', keybinding: `${MOD}Shift+P`, run: () => setQuick({ kind: 'commands' }) },
                { id: 'm-file', label: 'Go to File…', icon: 'go-to-file', keybinding: `${MOD}P`, run: () => setQuick({ kind: 'files' }) },
                { id: 'm-site', label: `Help: ${backLabel}`, icon: 'home', run: () => void goBack() },
              ],
            })
          }>
          <i className="codicon codicon-menu" />
        </button>
        <a
          href={backHref}
          className={styles.titleBack}
          title={backLabel}
          aria-label={backLabel}
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab/window: let the browser handle it
            e.preventDefault();
            void goBack();
          }}>
          <i className="codicon codicon-arrow-left" />
          {!narrow && <span>Knowledge Base</span>}
        </a>
        <span className={styles.titleSpacer} />
        <button type="button" className={styles.commandCenter} onClick={() => setQuick({ kind: 'files' })} title={`Search files (${MOD}P), commands (${MOD}Shift+P)`}>
          <i className="codicon codicon-search" />
          <span>{repo ? folderName : (courseInfo?.title ?? course)}</span>
        </button>
        <span className={styles.titleSpacer} />
        <span className={styles.titleActions}>
          <button type="button" title={`Toggle Primary Side Bar (${MOD}B)`} aria-label="Toggle side bar" onClick={() => update((l) => ({ sideView: l.sideView ? null : 'explorer' }))}>
            <i className={`codicon codicon-layout-sidebar-left${layout.sideView ? '' : '-off'}`} />
          </button>
          <button type="button" title={`Toggle Panel (${MOD}J)`} aria-label="Toggle panel" onClick={() => update((l) => ({ panelOpen: !l.panelOpen }))}>
            <i className={`codicon codicon-layout-panel${layout.panelOpen ? '' : '-off'}`} />
          </button>
        </span>
      </header>

      <div className={styles.main}>
        {/* ---- activity bar ---- */}
        <nav className={styles.activityBar} aria-label="Views">
          {(
            [
              ['explorer', 'files', `Explorer (${MOD}Shift+E)`],
              ['search', 'search', `Search (${MOD}Shift+F)`],
              ['wpilib', null, 'WPILib'],
              ['lessons', 'mortar-board', 'Lessons'],
            ] as [SideView, string | null, string][]
          ).filter(([view]) => !(isTeam && view === 'lessons')).map(([view, icon, title]) => (
            <button
              key={view}
              type="button"
              title={title}
              aria-label={title}
              aria-pressed={layout.sideView === view}
              className={clsx(styles.activityItem, layout.sideView === view && styles.activityActive)}
              onClick={() => setSideView(view)}>
              {icon ? <i className={`codicon codicon-${icon}`} /> : <WpilibLogo size={24} mono />}
              {view === 'explorer' && errors > 0 && <span className={styles.activityBadge}>{errors}</span>}
            </button>
          ))}
          <span className={styles.titleSpacer} />
          <button
            type="button"
            title={`${user.login} (GitHub)`}
            aria-label="Account"
            className={styles.activityItem}
            onClick={() =>
              setQuick({
                kind: 'pick',
                placeholder: `Signed in as ${user.login} (GitHub)`,
                items: [
                  ...(repo ? [{ id: 'gh', label: 'Open My Repository on GitHub', detail: repo, icon: 'github', run: () => window.open(`https://github.com/${repo}`, '_blank', 'noopener') }] : []),
                  { id: 'site', label: backLabel, icon: 'home', run: () => void goBack() },
                  { id: 'out', label: 'Sign Out', icon: 'sign-out', run: () => void api.logout().then(() => window.location.reload()) },
                ],
              })
            }>
            <i className="codicon codicon-account" />
          </button>
        </nav>

        {/* ---- side bar ---- */}
        {layout.sideView && (
          <>
            <aside className={styles.sideBar} style={{ width: layout.sideWidth }}>
              {layout.sideView === 'explorer' && (
                <Explorer
                  title={folderName}
                  tree={tree}
                  active={active}
                  expanded={layout.expanded}
                  diagnostics={problems}
                  onTitleClick={openProjectPick}
                  onToggle={(dir) => update((l) => ({ expanded: l.expanded.includes(dir) ? l.expanded.filter((d) => d !== dir && !d.startsWith(`${dir}/`)) : [...l.expanded, dir] }))}
                  onOpen={(p) => void openFile(p)}
                  onCollapseAll={() => update({ expanded: [] })}
                />
              )}
              {layout.sideView === 'search' && <SearchView tree={tree} loadAll={loadAllForSearch} onOpen={(p, line, col) => void openFile(p, line, col)} />}
              {layout.sideView === 'wpilib' && (
                <WpilibView
                  busy={busy}
                  simRunning={simRunning}
                  ready={Boolean(repo)}
                  toolCtx={toolCtx}
                  openTools={layout.tools}
                  onBuild={() => void run('build')}
                  onSimulate={() => void run('sim')}
                  onStop={() => void stopSim()}
                  onTool={(id) => openTool(id)}
                  onPalette={() => setQuick({ kind: 'commands' })}
                />
              )}
              {layout.sideView === 'lessons' && !isTeam && <LessonsView course={courseInfo} lesson={lesson} activeFile={active} activeWritable={writable} onReset={(id) => void resetFile(id)} />}
            </aside>
            <Sash
              direction="vertical"
              onStart={() => (dragStart.current.side = layout.sideWidth)}
              onMove={(dx) => update({ sideWidth: Math.min(Math.max(dragStart.current.side + dx, 170), 600) })}
              onDragging={setDragging}
              onReset={() => update({ sideWidth: DEFAULT_LAYOUT.sideWidth })}
            />
          </>
        )}

        {/* ---- editor area: groups + panel ---- */}
        <section className={styles.editorArea}>
          <div ref={groupsRef} className={styles.groups}>
            <div className={styles.groupWrap} style={{ order: 0, flex: `${weight('code')} 1 0` }}>
                  <div className={styles.group}>
                    <div className={styles.tabBar} role="tablist">
                      <div className={styles.tabScroll}>
                        {tabs.map((t) => {
                          const errs = problems.filter((d) => d.file === t && d.severity === 'error').length;
                          const ro = !tree.find((e) => e.path === t)?.writable;
                          return (
                            <div
                              key={t}
                              role="tab"
                              aria-selected={t === active}
                              className={clsx(styles.tab, t === active && styles.tabActive, errs > 0 && styles.tabError)}
                              onMouseDown={(e) => e.button === 1 && closeTab(t)}
                              title={isLibrary(t) ? (({ jar, pkg, name }) => `${pkg}/${name} (${jar}, read-only)`)(libraryLabel(t)) : t}>
                              <button type="button" className={styles.tabLabel} onClick={() => update({ active: t })}>
                                <i className={`codicon codicon-${fileIcon(tabName(t)).icon}`} style={{ color: fileIcon(tabName(t)).color }} />
                                {tabName(t)}
                                {ro && <i className={clsx('codicon codicon-lock', styles.tabLock)} />}
                                {errs > 0 && <span className={styles.tabErrCount}>{errs}</span>}
                              </button>
                              <button type="button" className={styles.tabClose} aria-label={`Close ${tabName(t)}`} onClick={() => closeTab(t)}>
                                <i className="codicon codicon-close" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      <div className={styles.tabActions}>
                        <button type="button" title="WPILib Command Palette" aria-label="WPILib commands" onClick={() => setQuick({ kind: 'pick', placeholder: 'WPILib commands', items: wpilibItems })}>
                          <WpilibLogo />
                        </button>
                      </div>
                    </div>
                    {active && (
                      <div className={styles.breadcrumbs}>
                        {crumbs.map((c, j) => (
                          <span key={j}>
                            {j > 0 && <i className="codicon codicon-chevron-right" />}
                            {j === crumbs.length - 1 && <i className={`codicon codicon-${fileIcon(c).icon}`} style={{ color: fileIcon(c).color }} />}
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className={styles.editor}>
                      {activeTab ? (
                        <Editor
                          path={modelPath(activeTab)}
                          value={contents[activeTab]}
                          language={languageOf(activeTab)}
                          theme="dark-modern"
                          beforeMount={defineTheme}
                          onMount={(ed, monaco) => {
                            monacoRef.current = monaco;
                            editorRef.current = ed;
                            setMonacoReady(true);
                            ed.onDidChangeCursorPosition((e) => setCursor({ line: e.position.lineNumber, column: e.position.column }));
                            ed.addAction({
                              id: 'frc190.lookUpApiDocs',
                              label: 'Look Up in API Docs',
                              contextMenuGroupId: 'navigation',
                              contextMenuOrder: 0,
                              run: () => void lookUpAtCursor(),
                            });
                          }}
                          // The file is whatever model the editor shows *now*, never this render's activeTab:
                          // switching to a read-only tab calls setValue(), which fires the previous
                          // render's onChange, and that wrote the new tab's text into the old file.
                          onChange={(v) => {
                            const p = relPath(editorRef.current?.getModel()?.uri.toString(true) ?? '');
                            if (!p || v === undefined || v === contentsRef.current[p]) return;
                            if (!treeRef.current.find((e) => e.path === p)?.writable) return;
                            onChange(p, v);
                          }}
                          options={{
                            readOnly: !writable,
                            readOnlyMessage: { value: readOnlyWhy },
                            'semanticHighlighting.enabled': true,
                            minimap: { enabled: true },
                            fontSize: 14,
                            fontFamily: "Consolas, 'Courier New', monospace",
                            tabSize: 2,
                            scrollBeyondLastLine: false,
                            automaticLayout: true,
                            renderLineHighlight: 'all',
                            stickyScroll: { enabled: true },
                          }}
                        />
                      ) : (
                        <div className={styles.watermark}>
                          {error ? (
                            <p className={styles.warn}>{error} Ask a mentor.</p>
                          ) : !repo ? (
                            <p>Opening workspace…</p>
                          ) : (
                            <>
                              <WpilibLogo size={120} mono />
                              <dl>
                                <dt>Show All Commands</dt>
                                <dd>
                                  <kbd>{MOD}Shift+P</kbd>
                                </dd>
                                <dt>Open Recent</dt>
                                <dd>
                                  <kbd>{MOD}R</kbd>
                                </dd>
                                <dt>Go to File</dt>
                                <dd>
                                  <kbd>{MOD}P</kbd>
                                </dd>
                                <dt>Simulate Robot Code</dt>
                                <dd>
                                  <kbd>F5</kbd>
                                </dd>
                                <dt>Look Up in API Docs</dt>
                                <dd>
                                  <kbd>{MOD}Shift+D</kbd>
                                </dd>
                              </dl>
                            </>
                          )}
                        </div>
                      )}
                    </div>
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
                        <span>{simEnded === 'crashed' ? 'The robot program crashed. Nothing to connect to.' : 'The simulator stopped.'}</span>
                        {simEnded === 'crashed' && (
                          <button type="button" onClick={() => showPanel('output')}>
                            Show error
                          </button>
                        )}
                        <button type="button" disabled={!!busy || !repo} onClick={() => void run('sim')}>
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

          {layout.panelOpen && (
            <>
              <Sash
                direction="horizontal"
                onStart={() => (dragStart.current.panel = layout.panelHeight)}
                onMove={(dy) => update({ panelHeight: Math.min(Math.max(dragStart.current.panel - dy, 80), 600) })}
                onDragging={setDragging}
                onReset={() => update({ panelHeight: DEFAULT_LAYOUT.panelHeight })}
              />
              <div className={styles.panel} style={{ height: layout.panelHeight }}>
                <div className={styles.panelTabs} role="tablist">
                  <button type="button" role="tab" aria-selected={layout.panelTab === 'problems'} className={clsx(layout.panelTab === 'problems' && styles.panelTabActive)} onClick={() => update({ panelTab: 'problems' })}>
                    Problems {problems.length > 0 && <span className={styles.panelBadge}>{problems.length}</span>}
                  </button>
                  <button type="button" role="tab" aria-selected={layout.panelTab === 'output'} className={clsx(layout.panelTab === 'output' && styles.panelTabActive)} onClick={() => update({ panelTab: 'output' })}>
                    Output
                  </button>
                  <span className={styles.titleSpacer} />
                  {layout.panelTab === 'output' && (
                    <button type="button" title="Clear Output" aria-label="Clear output" onClick={() => setConsoleLines([])}>
                      <i className="codicon codicon-clear-all" />
                    </button>
                  )}
                  <button type="button" title="Hide Panel" aria-label="Hide panel" onClick={() => update({ panelOpen: false })}>
                    <i className="codicon codicon-close" />
                  </button>
                </div>
                {layout.panelTab === 'problems' ? (
                  <div className={styles.problems}>
                    {problems.length === 0 && <p className={styles.muted}>No problems have been detected in the workspace.</p>}
                    {[...new Set(problems.map((d) => d.file))].map((f) => (
                      <div key={f}>
                        <div className={styles.problemFile}>
                          <i className="codicon codicon-chevron-down" />
                          <i className={`codicon codicon-${fileIcon(f).icon}`} style={{ color: fileIcon(f).color }} />
                          {f.slice(f.lastIndexOf('/') + 1)} <span className={styles.muted}>{f.slice(0, f.lastIndexOf('/'))}</span>
                          <span className={styles.treeCount}>{problems.filter((d) => d.file === f).length}</span>
                        </div>
                        {problems
                          .filter((d) => d.file === f)
                          .map((d, j) => (
                            <button key={j} type="button" className={styles.problem} onClick={() => void openFile(d.file, d.line, d.column)}>
                              <i className={`codicon codicon-${d.severity}`} style={{ color: d.severity === 'error' ? '#f14c4c' : '#cca700' }} />
                              <span>{d.message}</span>
                              <span className={styles.muted}>
                                {d.source} [Ln {d.line}, Col {d.column}]
                              </span>
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div ref={consoleRef} className={styles.console} aria-live="polite">
                    {consoleLines.map((l, j) => (
                      <pre key={j} className={clsx(l.kind === 'err' && styles.consoleErr, l.kind === 'info' && styles.consoleInfo)}>
                        {l.text}
                      </pre>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* ---- status bar ---- */}
      <footer className={styles.statusBar}>
        <span className={styles.statusRemote} title="FRC 190 training server">
          <WpilibLogo size={14} mono />
        </span>
        <span className={styles.statusItem} title={repo ? `github.com/${repo}` : undefined}>
          <i className="codicon codicon-git-branch" /> {opened?.branch ?? 'main'}
          {saveState === 'saving' && <i className="codicon codicon-sync codicon-modifier-spin" />}
        </span>
        <button type="button" className={styles.statusItem} title="Problems" onClick={() => showPanel('problems')}>
          <i className="codicon codicon-error" /> {errors} <i className="codicon codicon-warning" /> {warnings}
        </button>
        {simRunning && (
          <button type="button" className={styles.statusItem} title="Stop Simulation (Shift+F5)" onClick={() => void stopSim()}>
            <i className="codicon codicon-debug-alt" /> Simulating
          </button>
        )}
        {busy === 'build' && (
          <span className={styles.statusItem}>
            <i className="codicon codicon-loading codicon-modifier-spin" /> Building
          </span>
        )}
        {status?.queuedBuilds ? <span className={styles.statusItem}>{status.queuedBuilds} build(s) queued ahead of you</span> : null}
        <span className={styles.titleSpacer} />
        {serverVersion && (
          <span className={styles.statusItem} title={versionLines(serverVersion).join('\n')}>
            <i className="codicon codicon-server" /> {serverVersion.server.version}
          </span>
        )}
        {activeTab && (
          <span className={styles.statusItem}>
            Ln {cursor.line}, Col {cursor.column}
          </span>
        )}
        {activeTab && <span className={styles.statusItem}>Spaces: 2</span>}
        {activeTab && <span className={styles.statusItem}>UTF-8</span>}
        {activeTab && <span className={styles.statusItem}>{languageOf(activeTab) === JAVA_LANG ? 'Java' : languageOf(activeTab).toUpperCase()}</span>}
        {lspStatus && (
          <span
            className={clsx(styles.statusItem, lspStatus.state === 'error' && styles.statusError)}
            title={lspStatus.state === 'starting' ? 'The Java language server is loading your project (the first time takes about a minute).' : 'Java language server (IntelliSense)'}>
            <i className={clsx('codicon', lspStatus.state === 'starting' ? 'codicon-sync codicon-modifier-spin' : lspStatus.state === 'ready' ? 'codicon-coffee' : 'codicon-warning')} /> {lspStatus.message}
          </span>
        )}
        {activeTab && !writable && (
          <span className={styles.statusItem} title={readOnlyWhy}>
            <i className="codicon codicon-lock" /> Read-only
          </span>
        )}
        <span className={clsx(styles.statusItem, saveState === 'error' && styles.statusError)}>
          <i className={`codicon codicon-${saveState === 'error' ? 'warning' : 'check'}`} /> {saveLabel}
        </span>
        <button type="button" className={styles.statusItem} title="Notifications" aria-label="Notifications" onClick={() => setHiddenToasts([])}>
          <i className={`codicon codicon-${allToasts.length || hiddenToasts.length ? 'bell-dot' : 'bell'}`} />
        </button>
      </footer>

      {/* ---- notifications ---- */}
      {allToasts.length > 0 && (
        <div className={styles.toasts} aria-live="polite">
          {allToasts.map((t) => (
            <div key={t.id} className={styles.toast}>
              <i className={`codicon codicon-${t.kind === 'info' ? 'info' : t.kind}`} style={{ color: t.kind === 'error' ? '#f14c4c' : t.kind === 'warning' ? '#cca700' : '#3794ff' }} />
              <div className={styles.toastBody}>
                <div>{t.message}</div>
                {t.actions && (
                  <div className={styles.toastActions}>
                    {t.actions.map((a) => (
                      <button key={a.label} type="button" className={clsx(styles.vsButton, !a.primary && styles.vsButtonSecondary)} onClick={a.run}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={styles.toastClose}
                aria-label="Clear notification"
                onClick={() => {
                  setHiddenToasts((h) => [...h, t.id]);
                  setToasts((all) => all.filter((x) => x.id !== t.id));
                }}>
                <i className="codicon codicon-close" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ---- quick input ---- */}
      {quick?.kind === 'commands' && (
        <QuickInput placeholder="Type the name of a command to run." items={commands} initial="> " prefix=">" onPrefixChange={(has) => !has && setQuick({ kind: 'files' })} onClose={() => setQuick(null)} />
      )}
      {quick?.kind === 'files' && (
        <QuickInput
          placeholder="Search files by name (append > to see commands)"
          items={fileItems}
          prefix=">"
          onPrefixChange={(has) => has && setQuick({ kind: 'commands' })}
          onClose={() => setQuick(null)}
        />
      )}
      {quick?.kind === 'pick' && <QuickInput placeholder={quick.placeholder} items={quick.items} onClose={() => setQuick(null)} />}
      {quick?.kind === 'input' && <QuickInput placeholder={quick.placeholder} items={[]} onSubmit={quick.onSubmit} onClose={() => setQuick(null)} />}
    </div>
  );
}
