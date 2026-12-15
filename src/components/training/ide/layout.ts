import { useCallback, useEffect, useState } from 'react';
import type { ToolId } from './tools';

/**
 * The /ide page's arrangement, kept per project in localStorage (VS Code keeps its own layout:
 * tabs, sidebar, panel). Three zones side by side: the lesson, VS Code, and one dock whose tabs are
 * the open tools. A view is a named arrangement of the zones; what a student changes while in a
 * view is remembered for that view.
 */
export type ZoneId = 'lesson' | 'code' | 'dock';
export const ZONES: ZoneId[] = ['lesson', 'code', 'dock'];
export type ViewId = 'learn' | 'code' | 'drive' | 'tune' | 'paths';

export type ViewState = {
  /** Zones showing. */
  zones: Record<ZoneId, boolean>;
  /** Flex weight per zone. */
  weights: Record<ZoneId, number>;
};

/** Tools that live in the dock (the Driver Station is the bar along the bottom). */
export type DockTool = Exclude<ToolId, 'ds'>;

export type ViewInfo = { id: ViewId; title: string; icon: string; description: string; start: ViewState; /** Opened (and shown) with the view, the first one that's available. */ tools: DockTool[] };

export const VIEWS: ViewInfo[] = [
  {
    id: 'learn',
    title: 'Learn',
    icon: 'mortar-board',
    description: 'The lesson beside your code',
    start: { zones: { lesson: true, code: true, dock: false }, weights: { lesson: 1.1, code: 2, dock: 1.6 } },
    tools: [],
  },
  {
    id: 'code',
    title: 'Code',
    icon: 'code',
    description: 'Just your code',
    start: { zones: { lesson: false, code: true, dock: false }, weights: { lesson: 1, code: 2, dock: 1.6 } },
    tools: [],
  },
  {
    id: 'drive',
    title: 'Drive',
    icon: 'game',
    description: 'A big view of the robot while you drive it',
    start: { zones: { lesson: false, code: false, dock: true }, weights: { lesson: 1, code: 1, dock: 2.5 } },
    tools: ['ascope', 'elastic'],
  },
  {
    id: 'tune',
    title: 'Tune',
    icon: 'graph-line',
    description: 'Graphs beside your code',
    start: { zones: { lesson: false, code: true, dock: true }, weights: { lesson: 1, code: 1.2, dock: 2 } },
    tools: ['ascope'],
  },
  {
    id: 'paths',
    title: 'Paths',
    icon: 'map',
    description: 'Draw autonomous paths',
    start: { zones: { lesson: false, code: true, dock: true }, weights: { lesson: 1, code: 1, dock: 2.5 } },
    tools: ['pathplanner'],
  },
];
export const viewById = (id: ViewId): ViewInfo => VIEWS.find((v) => v.id === id)!;

export type Layout = {
  view: ViewId;
  views: Partial<Record<ViewId, ViewState>>;
  /** Open tools, in tab order. */
  tools: DockTool[];
  /** The dock's front tab. */
  tool?: DockTool;
  /** Tools the student closed: they no longer open by themselves (opening one by hand clears it). */
  dismissed: DockTool[];
};

export const DEFAULT_LAYOUT: Layout = { view: 'learn', views: {}, tools: [], dismissed: [] };

const DOCK_TOOLS: DockTool[] = ['ascope', 'elastic', 'pathplanner', 'docs'];
const key = (course: string) => `frc190.ide.layout.v2.${course}`;
/** Before the lesson pane: one column per tool. Its open and closed tools carry over. */
const oldKey = (course: string) => `frc190.ide.layout.${course}`;

const dockTools = (list: unknown): DockTool[] => (Array.isArray(list) ? DOCK_TOOLS.filter((t) => list.includes(t)) : []);

/** A saved layout, checked: anything missing or from another version falls back to the default. */
export function parseLayout(raw: string | null, old: string | null = null): Layout {
  try {
    const saved = JSON.parse(raw ?? old ?? 'null') as Partial<Layout> | null;
    if (!saved) return DEFAULT_LAYOUT;
    const tools = dockTools(saved.tools);
    const views: Layout['views'] = {};
    for (const { id } of raw ? VIEWS : []) {
      const v = saved.views?.[id];
      if (!v || !ZONES.some((z) => v.zones?.[z])) continue;
      if (!ZONES.every((z) => typeof v.zones?.[z] === 'boolean' && Number.isFinite(v.weights?.[z]) && v.weights[z] > 0)) continue;
      views[id] = { zones: { ...v.zones }, weights: { ...v.weights } };
    }
    return {
      view: VIEWS.some((v) => v.id === saved.view) ? saved.view! : DEFAULT_LAYOUT.view,
      views,
      tools,
      tool: tools.includes(saved.tool as DockTool) ? saved.tool : tools[0],
      dismissed: dockTools(saved.dismissed),
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

/** The current view's arrangement. */
export const viewState = (l: Layout): ViewState => l.views[l.view] ?? viewById(l.view).start;

/** Below this, three zones side by side are too cramped to work in: the IDE keeps to two. */
export const ROOMY_PX = 1500;

/**
 * On a smaller screen, what gives way when a third zone opens. Code and the tools trade places, so a
 * lesson stays up beside whichever one its steps are about.
 */
export function makeRoom(l: Layout, opened: ZoneId): Partial<Layout> {
  const { zones } = viewState(l);
  if (!zones.lesson || !zones.code || !zones.dock || !l.tools.length) return {};
  return changeView(l, { zones: { [opened === 'dock' ? 'code' : 'dock']: false } });
}

/** Changes the current view's arrangement. Hiding the last zone shows the code instead. */
export function changeView(l: Layout, change: { zones?: Partial<ViewState['zones']>; weights?: Partial<ViewState['weights']> }): Partial<Layout> {
  const now = viewState(l);
  const zones = { ...now.zones, ...change.zones };
  if (!ZONES.some((z) => zones[z])) zones.code = true;
  return { views: { ...l.views, [l.view]: { zones, weights: { ...now.weights, ...change.weights } } } };
}

/** Opens a tool's tab and shows the dock. 'auto' does nothing for a tool the student closed before. */
export function withTool(l: Layout, id: DockTool, how: 'manual' | 'auto'): Partial<Layout> {
  if (how === 'auto' && l.dismissed.includes(id)) return {};
  return {
    tools: l.tools.includes(id) ? l.tools : [...l.tools, id],
    // Opening by itself doesn't take the place of a tool the student is already looking at.
    tool: how === 'auto' && l.tool && viewState(l).zones.dock ? l.tool : id,
    dismissed: how === 'manual' ? l.dismissed.filter((t) => t !== id) : l.dismissed,
    ...changeView(l, { zones: { dock: true } }),
  };
}

/** Closes a tool's tab; the dock goes away with its last one. */
export function withoutTool(l: Layout, id: DockTool): Partial<Layout> {
  const at = l.tools.indexOf(id);
  const tools = l.tools.filter((t) => t !== id);
  return {
    tools,
    tool: l.tool === id ? tools[Math.min(at, tools.length - 1)] : l.tool,
    dismissed: l.dismissed.includes(id) ? l.dismissed : [...l.dismissed, id],
    ...(tools.length ? {} : changeView(l, { zones: { dock: false } })),
  };
}

/** Switches to a view, opening its tool if it has one. Picking the current view again puts it back as it started. */
export function withView(l: Layout, id: ViewId, available: (t: DockTool) => boolean): Partial<Layout> {
  const views = { ...l.views };
  if (l.view === id) delete views[id];
  const next = { ...l, view: id, views };
  const tools = viewById(id).tools.filter(available);
  if (!tools.length) return { view: id, views };
  // Keep the front tool if it belongs to this view; otherwise show the view's first one.
  const tool = l.tool && tools.includes(l.tool) ? l.tool : tools[0];
  return {
    view: id,
    tool,
    tools: l.tools.includes(tool) ? l.tools : [...l.tools, tool],
    dismissed: l.dismissed.filter((t) => t !== tool),
    ...changeView(next, { zones: { dock: true } }),
  };
}

function load(course: string): Layout {
  try {
    return parseLayout(window.localStorage.getItem(key(course)), window.localStorage.getItem(oldKey(course)));
  } catch {
    return DEFAULT_LAYOUT;
  }
}

/** The layout plus an updater; saved (debounced) on every change. */
export function useLayout(course: string): [Layout, (change: Partial<Layout> | ((l: Layout) => Partial<Layout>)) => void] {
  const [layout, setLayout] = useState<Layout>(() => load(course));
  useEffect(() => setLayout(load(course)), [course]);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(key(course), JSON.stringify(layout));
      } catch {
        /* storage full or blocked: the layout just won't persist */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [course, layout]);
  const update = useCallback(
    (change: Partial<Layout> | ((l: Layout) => Partial<Layout>)) =>
      setLayout((l) => ({ ...l, ...(typeof change === 'function' ? change(l) : change) })),
    [],
  );
  return [layout, update];
}
