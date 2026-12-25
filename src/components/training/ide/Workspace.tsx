import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import clsx from 'clsx';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import '@vscode/codicons/dist/codicon.css';
import { entryName, loadApiIndex, urlOf, type ApiEntry } from '@site/src/components/apidocs';
import ApiSearch from '@site/src/components/apidocs/ApiSearch';
import { rememberMentor } from '../mentor/isMentor';
import ApiTourButton from '@site/src/components/apidocs/ApiTourButton';
import ApiViewer from '@site/src/components/apidocs/ApiViewer';
import { ActivityTracker } from './activity';
import { Api, useApiBase, versionLines, type CourseInfo, type OpenResult, type ServerVersion, type TreeEntry, type User } from './api';
import DriverStation from './DriverStation';
import ElasticPane from './ElasticPane';
import LessonPane from './LessonPane';
import PathPlannerPane from './PathPlannerPane';
import RelatedPane from './RelatedPane';
import Tour, { type PageAction, type TourAction, type TourStep } from './Tour';
import { ideTourSteps } from './tourSteps';
import styles from './ide.module.css';
import { ROOMY_PX, VIEWS, ZONES, changeView, makeRoom, useLayout, viewById, viewState, withTool, withView, withoutTool, type DockTool, type ZoneId } from './layout';
import type { PaneMessage } from './lessonBridge';
import Sash from './shell/Sash';
import FitFrame from './FitFrame';
import { TOOLS, toolById, type ToolContext, type ToolId } from './tools';
import { isShortcut, shortcutLabel, toolKey, TOOL_KEYS, type KeyedTool } from '../../shortcuts';
import { NoNameWarning, TrackingNotice } from './Welcome';

/** The list of the IDE's keyboard shortcuts (opens in the lesson pane). */
const SHORTCUTS_DOC = '/training/IDE_SHORTCUTS';
/** Set once a student has taken (or turned down) the IDE tour in a project: it isn't offered there again by itself. */
const tourSeen = (course: string) => `frc190.ide.tourSeen.${course}`;

type Props = {
  course: string;
  lesson?: string;
  file?: string;
  /** The heading the student was reading when they opened the IDE. */
  at?: string;
  /** Start the IDE tour once VS Code is up (a lesson's Take the tour link). */
  tour?: boolean;
};

/** Below this width one zone shows at a time. */
const NARROW_PX = 1100;
const MIN_ZONE_PX = 260;
/** The lesson whose AdvantageScope layout was sent last (`<course>/<lesson>`), so each is sent once. */
const ASCOPE_APPLIED = 'frc190.ascope.layoutApplied';
/** HAL device types the robot outputs leave out: only XRP lessons use DIO. */
const NO_TYPES: string[] = [];
const DIO_ONLY = ['DIO'];
const lastPageKey = (course: string) => `frc190.ide.page.${course}`;
/** The robot program died: the sim panes say so instead of retrying forever. */
const ROBOT_CRASH = /The robot program quit unexpectedly|Unhandled exception/;

function WpilibLogo({ size = 16 }: { size?: number }): JSX.Element {
  const base = useBaseUrl('/img/training/wpilib/');
  return <img src={`${base}wpilib-icon.svg`} width={size} height={size} alt="" aria-hidden className={styles.wLogo} />;
}

/**
 * The training IDE for one project, in three zones: the lesson (any knowledge base page), the
 * student's real VS Code (code-server in their sandbox on the training server, in an iframe), and a
 * dock with a tab per open tool (AdvantageScope, Elastic, PathPlanner, API docs). The Driver Station
 * is a bar along the bottom. Views arrange the zones for a job (layout.ts).
 *
 * VS Code's own extension (platform/vscode-extension) asks for tools and lessons through the server;
 * this page listens on the project's console websocket. Tools also open by themselves when the sim
 * starts or a path is opened (unless the student closed that tool).
 */
export default function Workspace({ course, lesson, file, at, tour: tourAsked }: Props): JSX.Element {
  const { api: apiBase, ascope } = useApiBase();
  const { siteConfig } = useDocusaurusContext();
  const pathPlannerUrl = siteConfig.customFields?.pathPlannerUrl ? String(siteConfig.customFields.pathPlannerUrl) : undefined;
  const elasticUrl = siteConfig.customFields?.elasticUrl ? String(siteConfig.customFields.elasticUrl) : undefined;
  const api = useMemo(() => new Api(apiBase), [apiBase]);
  const history = useHistory();
  const [layout, update] = useLayout(course);
  // Someone who comes from a lesson's button wants that lesson and their code, whatever view they left open.
  // Once they're signed in, the button's `file` leaves the address, so a reload comes back to the view they were in.
  useEffect(() => {
    if (!file) return;
    update((l) => {
      const { lesson: page, code } = viewState(l).zones;
      const next = page && code ? l : { ...l, ...withView(l, 'learn', () => false) };
      // On a small screen a tool left open would squeeze both; its button is still there.
      return { ...next, ...changeView(next, { zones: { lesson: true, code: true, ...(window.innerWidth < ROOMY_PX && { dock: false }) } }) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const [user, setUser] = useState<User | null | undefined>(undefined);
  // Not before sign-in: signing in comes back to this address, and still needs the file.
  useEffect(() => {
    if (!user || !file) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('file');
    window.history.replaceState(window.history.state, '', url);
  }, [user, file]);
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
  /** The sandbox is moving to a newer image (an update): VS Code restarts at `at`, then reloads. */
  const [editorRestart, setEditorRestart] = useState<{ at: number }>();
  /** Bumped to reload the VS Code iframe (after its sandbox restarted). */
  const [editorKey, setEditorKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [narrow, setNarrow] = useState(false);
  /** The one zone showing on a narrow screen. */
  const [narrowZone, setNarrowZone] = useState<ZoneId>('code');
  const [dsExpanded, setDsExpanded] = useState(false);
  /** The page in the lesson pane, and where to send it next. */
  const [page, setPage] = useState<{ path: string; title: string }>();
  const [paneGo, setPaneGo] = useState<{ to: string; n: number }>();
  const [notice, setNotice] = useState<string>();
  const [toolMenu, setToolMenu] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [docsQuery, setDocsQuery] = useState('');
  const [docsUrl, setDocsUrl] = useState<string>();
  const [docsSelected, setDocsSelected] = useState<string>();
  const [lessonRefs, setLessonRefs] = useState<{ label: string; name: string }[]>([]);
  const [ascopeSeen, setAscopeSeen] = useState(false);
  /** The page a See also link opened in the Related tab. */
  const [relatedGo, setRelatedGo] = useState<{ to: string; n: number }>();
  /** The IDE tour, and the latest thing VS Code says the student did during it. */
  const [touring, setTouring] = useState(false);
  const [tourEvent, setTourEvent] = useState<{ event: string; n: number }>();
  const [tourOffer, setTourOffer] = useState(false);
  const vscodeFrame = useRef<HTMLIFrameElement>(null);
  const [ascopeKey, setAscopeKey] = useState(0);
  const groupsRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ a: 0, b: 0, px: 0 });
  /** What the student does here, for the mentors' page (activity.ts). */
  const tracker = useMemo(() => new ActivityTracker(), []);
  tracker.lesson ??= lesson;
  useEffect(() => {
    const detach = tracker.attach(document, 'ide');
    return () => {
      detach();
      tracker.dispose();
    };
  }, [tracker]);

  const courseInfo = courses.find((c) => c.id === course);
  const isTeam = opened?.kind === 'team';
  /** A plain Java course runs in a terminal: no simulator, Driver Station or robot tools. */
  const robot = courseInfo?.runtime !== 'java';
  const toolCtx: ToolContext = { robot, hasRelated: Boolean(relatedGo), hasPaths: tree.some((e) => e.path.startsWith('src/main/deploy/pathplanner/')), pathPlannerUrl, elasticUrl };
  const toolCtxRef = useRef(toolCtx);
  toolCtxRef.current = toolCtx;
  const ntUrl = api.wsUrl(`/api/workspaces/${course}/nt`);
  const elasticSrc = `${elasticUrl}?${new URLSearchParams({ nt: ntUrl, project: course })}`;
  const ascopeUrl = `${ascope}/?nt=${encodeURIComponent(ntUrl)}`;

  /** The lesson page this IDE was opened for, or the site home. */
  const lessonDoc = lesson && courseInfo && !isTeam ? courseInfo.lessons.find((l) => l.id === lesson)?.doc : undefined;
  const backHref = lessonDoc ? `/${lessonDoc}` : '/';
  const backHrefRef = useRef(backHref);
  backHrefRef.current = backHref;

  // ---- tools --------------------------------------------------------------------------------
  const tight = () => (groupsRef.current?.clientWidth ?? window.innerWidth) < ROOMY_PX;
  /** Opens a tool. 'auto' respects the student having closed it before; 'manual' resets that. */
  const openTool = useCallback(
    (id: ToolId, how: 'manual' | 'auto' = 'manual') => {
      tracker.track('tool-open', { tool: id, how });
      if (id === 'ds') {
        // Always on screen; asking for it opens the outputs above the bar.
        if (how === 'manual') setDsExpanded(true);
        return;
      }
      if (!toolById(id).available(toolCtxRef.current)) return;
      update((l) => {
        const next = { ...l, ...withTool(l, id, how) };
        return tight() && !viewState(l).zones.dock ? { ...next, ...makeRoom(next, 'dock') } : next;
      });
      if (how === 'manual') setNarrowZone('dock');
    },
    [update, tracker],
  );
  const openToolRef = useRef(openTool);
  openToolRef.current = openTool;
  const closeTool = useCallback(
    (id: DockTool) => {
      tracker.track('tool-close', { tool: id });
      update((l) => withoutTool(l, id));
    },
    [update, tracker],
  );
  const showZone = useCallback(
    (zone: ZoneId, show: boolean) => {
      update((l) => {
        const next = { ...l, ...changeView(l, { zones: { [zone]: show } }) };
        return show && tight() ? { ...next, ...makeRoom(next, zone) } : next;
      });
      if (show) setNarrowZone(zone);
    },
    [update],
  );
  const popOut = (id: DockTool) => {
    const url = id === 'ascope' ? ascopeUrl : id === 'pathplanner' ? pathPlannerUrl : id === 'elastic' ? elasticSrc : id === 'related' ? relatedGo?.to : undefined;
    if (!url) return;
    window.open(url, `frc190-${id}`, 'noopener');
    closeTool(id);
  };

  // The tools' shortcuts while this page has focus (the Driver Station bar, the dock's tabs, ...).
  // VS Code binds the same keys inside the editor, and the lesson pane passes them on. Capture, so
  // the site-wide API docs drawer doesn't open over the IDE as well.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tool = (Object.keys(TOOL_KEYS) as KeyedTool[]).find((id) => isShortcut(e, TOOL_KEYS[id]));
      if (!tool) return;
      e.preventDefault();
      e.stopPropagation();
      openToolRef.current(tool);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // Sim started → AdvantageScope (unless the student closed it before).
  const wasRunning = useRef(false);
  useEffect(() => {
    if (simRunning && !wasRunning.current) {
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

  // ---- the lesson beside the code -------------------------------------------------------------
  /** The page the pane starts on: the lesson, else wherever the student last was, else the first lesson. */
  const startPage = useMemo(() => {
    if (!opened) return undefined;
    if (lessonDoc) return `/${lessonDoc}${at ? `#${at}` : ''}`;
    const last = window.localStorage.getItem(lastPageKey(course));
    if (last?.startsWith('/')) return last;
    const first = courseInfo?.lessons[0]?.doc;
    return first ? `/${first}` : '/';
    // The first answer stands: after that the student moves around inside the pane.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(opened), courses.length > 0]);

  const openLesson = useCallback(
    (id?: string) => {
      const doc = id && courseInfo?.lessons.find((l) => l.id === id)?.doc;
      if (doc) setPaneGo((g) => ({ to: `/${doc}`, n: (g?.n ?? 0) + 1 }));
      showZone('lesson', true);
    },
    [courseInfo, showZone],
  );
  const openLessonRef = useRef(openLesson);
  openLessonRef.current = openLesson;

  const onPaneMessage = (msg: PaneMessage) => {
    if (msg.frc190 === 'track') {
      tracker.track(msg.type, msg.data, 'lesson');
      return;
    }
    if (msg.frc190 === 'page') {
      setPage({ path: msg.path, title: msg.title });
      window.localStorage.setItem(lastPageKey(course), msg.path);
      const here = courseInfo?.lessons.find((l) => `/${l.doc}` === msg.path.replace(/\/$/, ''));
      // A page that isn't a lesson (an API page, the shortcuts) still counts for the lesson they were on.
      tracker.pageShown(msg.path, msg.title, here?.id ?? tracker.lesson, lessonShownRef.current);
      // The address bar and the API docs suggestions follow the lesson.
      if (here && here.id !== lesson) history.replace(`/ide?${new URLSearchParams({ course, lesson: here.id })}`);
    } else if (msg.frc190 === 'show') {
      tracker.track('show-in-code', { lesson: msg.lesson, file: msg.file }, 'lesson');
      if (!msg.file) return;
      setNarrowZone('code');
      showZone('code', true);
      api.show(course, msg.file, msg.lesson && `TODO(${msg.lesson})`).catch((e: Error) => setNotice(`Couldn't open that file: ${e.message}`));
    } else if (msg.frc190 === 'docs') void lookUpRef.current(msg.query);
    else if (msg.frc190 === 'tool') openTool(msg.tool);
    else if (msg.frc190 === 'related') showRelated(msg.path, msg.from);
    else if (msg.frc190 === 'tour') startTour('lesson');
  };

  /** A See also link: that page in the Related tab, beside the lesson. */
  const showRelated = (path: string, from?: string) => {
    if (!path.startsWith('/')) return;
    tracker.track('related-open', { path, from: from ?? page?.path }, 'lesson');
    setRelatedGo((g) => ({ to: path, n: (g?.n ?? 0) + 1 }));
    // The tool is available once there's a page for it: open it after this render.
    setTimeout(() => openToolRef.current('related'), 0);
  };

  // ---- the IDE tour -------------------------------------------------------------------------------
  const startTour = useCallback(
    (how: 'menu' | 'offer' | 'lesson' | 'link') => {
      setTourOffer(false);
      window.localStorage.setItem(tourSeen(course), '1');
      tracker.track('tour-start', { how });
      void api.tour(course, 'start').catch(() => undefined);
      setTouring(true);
    },
    [api, course, tracker],
  );
  const endTour = (finished: boolean, at?: number) => {
    tracker.track('tour-end', { finished, at });
    void api.tour(course, 'end').catch(() => undefined);
    setTouring(false);
  };
  const tourAt = useRef(0);
  const tourVsCode = useCallback((action: TourAction, f?: string) => void api.tour(course, action, f).catch(() => undefined), [api, course]);
  const tourPage = (action: PageAction) => {
    if (action === 'showLesson') showZone('lesson', true);
    else if (action === 'showCode') showZone('code', true);
    else if (action === 'openDocs') openTool('docs');
    else if (action === 'closeDocs') closeTool('docs');
  };
  const tourStep = (index: number, step: TourStep) => {
    tourAt.current = index;
    tracker.track('tour-step', { index, step: step.id });
  };

  /** Each page the lesson pane loads gets the tracker's listeners (and the last page loses them). */
  const detachLesson = useRef<() => void>(undefined);
  const onLessonLoad = useCallback(
    (win: Window) => {
      detachLesson.current?.();
      detachLesson.current = tracker.attach(win.document, 'lesson');
    },
    [tracker],
  );

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(undefined), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // ---- AdvantageScope: the lesson's own layout ---------------------------------------------------
  // Lite (platform/advantagescope-lite/ide-layout.patch) says when it's ready; then it gets the open
  // lesson's layout (static/training-ascope/, from training/<course>/ascope/ via `pages`), and the
  // next one whenever the lesson changes. Once per lesson: after that the arrangement is the
  // student's, and AdvantageScope keeps it across reloads.
  const ascopeWin = useRef<Window | null>(null);
  const sendAscopeLayout = useCallback(async () => {
    const w = ascopeWin.current;
    if (!w || !lesson || isTeam) return;
    const key = `${course}/${lesson}`;
    if (window.localStorage.getItem(ASCOPE_APPLIED) === key) return;
    const r = await fetch(`/training-ascope/${course}/${lesson}.json`).catch(() => undefined);
    if (!r?.ok) return;
    const { layout, liveMode } = (await r.json()) as { layout: unknown; liveMode?: string };
    w.postMessage({ type: 'frc190-layout', layout, liveMode }, new URL(ascope).origin);
    window.localStorage.setItem(ASCOPE_APPLIED, key);
  }, [ascope, course, lesson, isTeam]);
  useEffect(() => {
    if (!ascope) return undefined;
    const origin = new URL(ascope).origin;
    const listen = (e: MessageEvent) => {
      if (e.origin !== origin || (e.data as { type?: string })?.type !== 'frc190-ready') return;
      ascopeWin.current = e.source as Window;
      void sendAscopeLayoutRef.current();
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [ascope]);
  const sendAscopeLayoutRef = useRef(sendAscopeLayout);
  sendAscopeLayoutRef.current = sendAscopeLayout;
  useEffect(() => {
    void sendAscopeLayout();
  }, [sendAscopeLayout]);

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

  // Check my lesson: which lessons have passed (the lesson pane shows a ✓).
  const [passed, setPassed] = useState<string[]>();
  useEffect(() => {
    if (!opened || isTeam) return;
    api.progress(course).then((r) => setPassed(r.passed)).catch(() => setPassed([]));
  }, [api, course, opened, isTeam]);
  const checkLesson = useCallback((lesson: string) => api.checkLesson(course, lesson), [api, course]);

  const refreshTree = useCallback(() => {
    api.tree(course).then((r) => setTree(r.tree)).catch(() => undefined);
  }, [api, course]);

  // ---- console websocket: sim status, git events, and what VS Code asks this page to do -----------
  useEffect(() => {
    if (!opened) return undefined;
    let ws: WebSocket | undefined;
    let closed = false;
    const connect = () => {
      const sock = new WebSocket(api.wsUrl(`/api/workspaces/${course}/console`));
      ws = sock;
      sock.onopen = () => {
        void api.status(course).then((s) => setSimRunning(s.simRunning ?? false)).catch(() => undefined);
        tracker.connect((events) => {
          if (sock.readyState !== WebSocket.OPEN) return false;
          sock.send(JSON.stringify({ type: 'activity', events }));
          return true;
        });
      };
      ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'output') {
          if (ROBOT_CRASH.test(msg.text)) simCrashSeen.current = true;
        } else if (msg.type === 'sandbox') {
          if (msg.event === 'restarting') setEditorRestart({ at: Date.now() + (Number(msg.seconds) || 0) * 1000 });
          else if (msg.event === 'restarted') {
            setEditorRestart(undefined);
            setEditorKey((k) => k + 1);
          }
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
          } else if (msg.action === 'lesson') openLessonRef.current(msg.lesson ? String(msg.lesson) : undefined);
          else if (msg.action === 'progress') {
            const id = String(msg.passed);
            setPassed((p) => (p?.includes(id) ? p : [...(p ?? []), id]));
          }
          else if (msg.action === 'docs') void lookUpRef.current(String(msg.query ?? ''));
          else if (msg.action === 'tourEvent') setTourEvent((t) => ({ event: String(msg.event ?? ''), n: (t?.n ?? 0) + 1 }));
          else if (msg.action === 'navigate') {
            if (msg.to === 'welcome') history.push('/ide');
            else window.location.href = backHrefRef.current;
          }
        }
      };
      ws.onclose = (ev) => {
        tracker.connect(undefined);
        if (ev.code === 4401) {
          // Signed out (by a mentor, or the session ended): back to the sign-in page.
          setSignedOut(true);
          rememberMentor(false);
          setUser(null);
          return;
        }
        if (!closed) setTimeout(connect, 3000);
      };
    };
    connect();
    return () => {
      closed = true;
      tracker.flush();
      ws?.close();
    };
  }, [api, course, opened, refreshTree, history, tracker]);

  // The tour: asked for by a link, else offered once to someone who hasn't seen it.
  useEffect(() => {
    if (!opened?.editor || !courseInfo) return;
    if (tourAsked) startTour('link');
    else if (!window.localStorage.getItem(tourSeen(course))) setTourOffer(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the IDE is up
  }, [Boolean(opened?.editor), Boolean(courseInfo)]);

  // The IDE opened: the screen it's on and the browser, once.
  useEffect(() => {
    if (!opened) return;
    tracker.track('ide-open', { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio, userAgent: navigator.userAgent.slice(0, 300), view: layout.view });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [Boolean(opened), tracker]);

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
  useEffect(() => {
    if (!editorRestart) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [editorRestart]);

  const simulate = () =>
    void api
      .startSim(course)
      .then((r) => {
        const n = r.diagnostics.filter((d) => d.severity === 'error').length;
        if (!r.ok) setNotice(`Your code has ${n || 'some'} error${n === 1 ? '' : 's'}, so it can't simulate yet. VS Code underlines them in red.`);
      })
      .catch((e: Error) => setNotice(`Couldn't start the simulator: ${e.message}`));
  const stopSim = () => void api.stopSim(course).catch(() => undefined);

  // Views and which zones show, as the student changes them.
  const shownZones = opened?.editor ? (() => {
    const v = viewState(layout);
    return `${v.zones.lesson ? 'L' : ''}${v.zones.code ? 'C' : ''}${v.zones.dock ? 'D' : ''}`;
  })() : '';
  useEffect(() => {
    if (!shownZones) return;
    tracker.track('view', { view: layout.view, lesson: shownZones.includes('L'), code: shownZones.includes('C'), dock: shownZones.includes('D'), narrow });
  }, [layout.view, shownZones, narrow, tracker]);
  const lessonShownRef = useRef(true);
  const lessonShown = narrow ? narrowZone === 'lesson' : shownZones.includes('L');
  lessonShownRef.current = lessonShown;
  useEffect(() => tracker.lessonVisible(lessonShown), [lessonShown, tracker]);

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
        <TrackingNotice />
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
        <TrackingNotice />
      </div>
    );
  }

  // ---- render: the lesson, VS Code and the tools ------------------------------------------------
  const view = viewState(layout);
  const tools = layout.tools.filter((id) => toolById(id).available(toolCtx));
  const front = layout.tool && tools.includes(layout.tool) ? layout.tool : tools[0];
  const wanted: Record<ZoneId, boolean> = { lesson: view.zones.lesson, code: view.zones.code, dock: view.zones.dock && tools.length > 0 };
  const anyZone = ZONES.some((z) => wanted[z]);
  const narrowShown: ZoneId = narrowZone === 'dock' && tools.length === 0 ? 'code' : narrowZone;
  const shown = (z: ZoneId): boolean => (narrow ? z === narrowShown : anyZone ? wanted[z] : z === 'code');
  const zones = ZONES.filter(shown);
  const startZoneDrag = (left: ZoneId, right: ZoneId) => {
    const width = groupsRef.current?.clientWidth ?? 1000;
    const total = zones.reduce((sum, z) => sum + view.weights[z], 0);
    dragStart.current = { a: view.weights[left], b: view.weights[right], px: width / total };
  };
  const moveZoneSash = (left: ZoneId, right: ZoneId, dx: number) => {
    const { a, b, px } = dragStart.current;
    const min = Math.min(MIN_ZONE_PX / px, (a + b) / 2);
    const na = Math.min(Math.max(a + dx / px, min), a + b - min);
    update((l) => changeView(l, { weights: { [left]: na, [right]: a + b - na } }));
  };
  const resetSash = () => update((l) => changeView(l, { weights: viewById(l.view).start.weights }));
  const closed = TOOLS.filter((t): t is typeof t & { id: DockTool } => t.id !== 'ds' && t.available(toolCtx) && !tools.includes(t.id as DockTool));
  const mainClass = courseInfo?.mainClass ?? (isTeam ? undefined : 'first.Main');
  const tourSteps = ideTourSteps({
    robot,
    mainFile: mainClass ? `src/main/java/${mainClass.replaceAll('.', '/')}.java` : (tree.find((e) => e.path.endsWith('/Main.java'))?.path ?? 'src/main/java/Main.java'),
    elastic: Boolean(elasticUrl),
  });

  const renderTool = (id: DockTool): ReactNode => {
    switch (id) {
      case 'ascope':
        return simRunning || ascopeSeen ? (
          <FitFrame key={ascopeKey} minWidth={800} minHeight={400} src={ascopeUrl} title="AdvantageScope" allow="fullscreen; clipboard-read; clipboard-write" />
        ) : (
          <div className={styles.toolEmpty}>
            <i className="codicon codicon-graph-line" />
            <p>AdvantageScope shows live data from the simulator. Press F5 in VS Code (WPILib: Simulate Robot Code) to start it.</p>
            <button type="button" className={styles.vsButton} onClick={simulate}>
              <i className="codicon codicon-debug-start" /> Simulate Robot Code
            </button>
          </div>
        );
      case 'elastic':
        return simRunning || ascopeSeen ? (
          <ElasticPane url={elasticSrc} api={api} course={course} tree={tree} />
        ) : (
          <div className={styles.toolEmpty}>
            <i className="codicon codicon-dashboard" />
            <p>Elastic is the dashboard the drive team uses. It shows live values from the simulator, so start that first.</p>
            <button type="button" className={styles.vsButton} onClick={simulate}>
              <i className="codicon codicon-debug-start" /> Simulate Robot Code
            </button>
          </div>
        );
      case 'docs':
        return (
          <div className={styles.docsPane}>
            <div className={styles.docsSearch}>
              <ApiTourButton newTab className={styles.docsTour} />
              <ApiSearch query={docsQuery} onPick={showDoc} selected={docsSelected} suggestions={lessonRefs} autoFocus={!docsUrl} />
            </div>
            <div className={styles.docsViewer}>
              {docsUrl ? (
                <ApiViewer url={docsUrl} onNavigate={setDocsUrl} />
              ) : (
                <p className={styles.muted}>Search, or right-click a word in your code and pick Look Up in API Docs ({shortcutLabel(TOOL_KEYS.docs)}).</p>
              )}
            </div>
          </div>
        );
      case 'related':
        return <RelatedPane course={course} go={relatedGo} onMessage={onPaneMessage} onPage={(path, title) => tracker.track('related-page', { path, title }, 'lesson')} />;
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
      {editorRestart && !restart && (
        <div className={clsx(styles.simEndedBanner, styles.restartBanner)} role="status">
          <i className="codicon codicon-sync" />
          <span>
            {editorRestart.at > now
              ? `VS Code restarts in ${Math.ceil((editorRestart.at - now) / 1000)} s for an update. Your files are saved first; you don't need to do anything.`
              : 'VS Code is restarting for an update. It comes back by itself in a moment.'}
          </span>
        </div>
      )}
      <nav className={styles.viewBar} aria-label="Views" data-tour="bar">
        <a className={styles.titleBack} href={backHref} title="Leave the IDE" data-tour="back">
          <i className="codicon codicon-chevron-left" /> Knowledge base
        </a>
        <span className={styles.titleSpacer} />
        {narrow ? (
          <div className={styles.viewTabs} role="tablist" aria-label="Show">
            {(['lesson', 'code'] as ZoneId[]).map((z) => (
              <button key={z} type="button" role="tab" aria-selected={narrowShown === z} className={clsx(styles.viewTab, narrowShown === z && styles.viewTabActive)} onClick={() => setNarrowZone(z)}>
                {z === 'lesson' ? 'Lesson' : 'Code'}
              </button>
            ))}
            {tools.length > 0 && (
              <button type="button" role="tab" aria-selected={narrowShown === 'dock'} className={clsx(styles.viewTab, narrowShown === 'dock' && styles.viewTabActive)} onClick={() => setNarrowZone('dock')}>
                Tools
              </button>
            )}
          </div>
        ) : (
          <div className={styles.viewTabs} role="radiogroup" aria-label="View" data-tour="views">
            {VIEWS.filter((v) => !v.tools.length || v.tools.some((t) => toolById(t).available(toolCtx))).map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={layout.view === v.id}
                title={v.description}
                className={clsx(styles.viewTab, layout.view === v.id && styles.viewTabActive)}
                onClick={() => update((l) => withView(l, v.id, (t) => toolById(t).available(toolCtx)))}>
                <i className={`codicon codicon-${v.icon}`} /> {v.title}
              </button>
            ))}
          </div>
        )}
        <span className={styles.titleSpacer} />
        <div className={styles.zoneToggles} data-tour="zones">
          {!narrow && (
            <>
              <button type="button" aria-pressed={wanted.lesson} title="Show or hide the lesson" onClick={() => showZone('lesson', !view.zones.lesson)}>
                <i className="codicon codicon-mortar-board" /> Lesson
              </button>
              <button type="button" aria-pressed={wanted.code} title="Show or hide your code" onClick={() => showZone('code', !view.zones.code)}>
                <i className="codicon codicon-code" /> Code
              </button>
            </>
          )}
          <div
            data-tour="tools-menu"
            className={styles.toolMenuWrap}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setToolMenu(false)}
            onKeyDown={(e) => e.key === 'Escape' && setToolMenu(false)}>
            <button type="button" aria-expanded={toolMenu} title="Open a tool" onClick={() => setToolMenu((m) => !m)}>
              <i className="codicon codicon-tools" /> Tools <i className="codicon codicon-chevron-down" />
            </button>
            {toolMenu && (
              <div className={styles.toolMenu}>
                {TOOLS.filter((t) => t.available(toolCtx)).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      openTool(t.id);
                      setToolMenu(false);
                    }}>
                    <i className={`codicon codicon-${t.icon}`} />
                    <span>
                      <strong>{t.title}</strong>
                      <small>{t.description}</small>
                    </span>
                    {toolKey(t.id) && <kbd className={styles.toolKey}>{shortcutLabel(toolKey(t.id)!)}</kbd>}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.toolMenuFooter}
                  onClick={() => {
                    setPaneGo((g) => ({ to: SHORTCUTS_DOC, n: (g?.n ?? 0) + 1 }));
                    showZone('lesson', true);
                    setToolMenu(false);
                  }}>
                  <i className="codicon codicon-keyboard" />
                  <span>All keyboard shortcuts</span>
                </button>
              </div>
            )}
          </div>
        </div>
        <button type="button" className={styles.tourButton} data-tour="tour-button" title="Take the IDE tour" aria-label="Take the IDE tour" onClick={() => startTour('menu')}>
          <i className="codicon codicon-compass" /> <span>Tour</span>
        </button>
        {user?.mentor && (
          <a className={styles.mentorButton} href="/mentor" target="_blank" rel="noreferrer" title="How the students are doing (mentors only)" aria-label="Student progress">
            <i className="codicon codicon-pulse" /> <span>Student progress</span>
          </a>
        )}
      </nav>
      {tourOffer && !touring && (
        <div className={clsx(styles.simEndedBanner, styles.tourBanner)} role="status">
          <i className="codicon codicon-compass" />
          <span>New to this IDE? A short tour shows every part of it, and has you try a few things.</span>
          <button type="button" onClick={() => startTour('offer')}>
            Take the tour
          </button>
          <button
            type="button"
            onClick={() => {
              setTourOffer(false);
              window.localStorage.setItem(tourSeen(course), '1');
              tracker.track('tour-declined');
            }}>
            No thanks
          </button>
        </div>
      )}
      {notice && (
        <div className={styles.simEndedBanner} role="status">
          <i className="codicon codicon-info" />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(undefined)}>
            OK
          </button>
        </div>
      )}
      {/* Zones and tools stay mounted when hidden (they keep their sockets, scroll and undo). Hidden
          ones stay full size with `visibility`, so AdvantageScope, PathPlanner and Elastic never lay
          themselves out at zero width. */}
      <div className={styles.groups} ref={groupsRef}>
        {ZONES.map((z) => {
          const slot = zones.indexOf(z);
          const visible = slot >= 0;
          const left = zones[slot - 1];
          return (
            <Fragment key={z}>
              {visible && slot > 0 && (
                <Sash direction="vertical" onStart={() => startZoneDrag(left, z)} onMove={(dx) => moveZoneSash(left, z, dx)} onDragging={setDragging} onReset={resetSash} />
              )}
              <div data-tour={z} className={clsx(styles.toolGroup, !visible && styles.offstage)} style={visible ? { flex: `${view.weights[z]} 1 0` } : undefined} aria-hidden={!visible}>
                {z === 'lesson' && startPage && (
                  <LessonPane course={course} start={startPage} go={paneGo} title={page?.title} onFrameLoad={onLessonLoad} onMessage={onPaneMessage} onCheck={isTeam ? undefined : checkLesson} passed={passed} onClose={() => showZone('lesson', false)} />
                )}
                {z === 'code' && (
                  <div className={styles.toolBody}>
                    <iframe ref={vscodeFrame} key={editorKey} className={styles.vscodeFrame} src={`${apiBase}${opened.editor}`} title="VS Code" allow="clipboard-read; clipboard-write; fullscreen" />
                  </div>
                )}
                {z === 'dock' && tools.length > 0 && (
                  <>
                    <div className={styles.tabBar}>
                      <div className={styles.tabScroll} role="tablist" aria-label="Tools">
                        {tools.map((id) => (
                          <div key={id} className={clsx(styles.tab, id === front && styles.tabActive)}>
                            <button type="button" role="tab" aria-selected={id === front} className={styles.tabLabel} onClick={() => update({ tool: id })}>
                              <i className={`codicon codicon-${toolById(id).icon}`} />
                              {toolById(id).title}
                            </button>
                            <button type="button" className={styles.tabClose} aria-label={`Close ${toolById(id).title}`} onClick={() => closeTool(id)}>
                              <i className="codicon codicon-close" />
                            </button>
                          </div>
                        ))}
                        {closed.map((t) => (
                          <button key={t.id} type="button" className={styles.tabGhost} title={toolKey(t.id) ? `Open ${t.title} (${shortcutLabel(toolKey(t.id)!)})` : `Open ${t.title}`} aria-label={`Open ${t.title}`} onClick={() => openTool(t.id)}>
                            <i className={`codicon codicon-${t.icon}`} />
                          </button>
                        ))}
                      </div>
                      <div className={styles.tabActions}>
                        {front === 'ascope' && (
                          <button type="button" title="Reload AdvantageScope" aria-label="Reload AdvantageScope" onClick={() => setAscopeKey((k) => k + 1)}>
                            <i className="codicon codicon-refresh" />
                          </button>
                        )}
                        {front && toolById(front).popOut && (
                          <button type="button" title="Open in New Window" aria-label={`Open ${toolById(front).title} in a new window`} onClick={() => popOut(front)}>
                            <i className="codicon codicon-link-external" />
                          </button>
                        )}
                      </div>
                    </div>
                    {simEnded && !simRunning && (front === 'ascope' || front === 'elastic') && (
                      <div className={clsx(styles.simEndedBanner, simEnded === 'crashed' && styles.simEndedCrashed)} role="status">
                        <i className={`codicon codicon-${simEnded === 'crashed' ? 'error' : 'debug-stop'}`} />
                        <span>{simEnded === 'crashed' ? 'The robot program crashed (see the WPILib output in VS Code).' : 'The simulator stopped.'}</span>
                        <button type="button" onClick={simulate}>
                          Simulate again
                        </button>
                      </div>
                    )}
                    <div className={styles.toolBody}>
                      {tools.map((id) => (
                        <div key={id} className={clsx(styles.toolSlot, id !== front && styles.offstage)} aria-hidden={id !== front}>
                          {renderTool(id)}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {dragging && <div className={styles.dragShield} />}
              </div>
            </Fragment>
          );
        })}
      </div>
      {touring && (
        <Tour
          steps={tourSteps}
          vscodeFrame={() => vscodeFrame.current}
          event={tourEvent}
          onVsCode={tourVsCode}
          onPage={tourPage}
          onStep={tourStep}
          onClose={(finished) => endTour(finished, tourAt.current)}
        />
      )}
      {robot && (
      <div data-tour="ds">
      <DriverStation
        url={api.wsUrl(`/api/workspaces/${course}/halsim`)}
        running={simRunning}
        hiddenTypes={course === 'xrp' ? NO_TYPES : DIO_ONLY}
        expanded={dsExpanded}
        onExpand={setDsExpanded}
        onSimulate={simulate}
        onStop={stopSim}
        onState={(enabled, mode) => tracker.track('robot-state', { enabled, mode })}
      />
      </div>
      )}
    </div>
  );
}
