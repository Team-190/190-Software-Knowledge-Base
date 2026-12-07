import { useCallback, useEffect, useState } from 'react';
import type { ToolId } from './tools';

/** The side-bar views, like VS Code's activity bar. */
export type SideView = 'explorer' | 'search' | 'wpilib' | 'lessons';
export type PanelTab = 'problems' | 'output';

/** Everything about the IDE's arrangement that survives a reload (per course, in localStorage). */
export type Layout = {
  sideView: SideView | null;
  sideWidth: number;
  panelOpen: boolean;
  panelHeight: number;
  panelTab: PanelTab;
  /** Open tool panes, left to right, beside the code editor group. */
  tools: ToolId[];
  /** Flex weight per editor group ('code' or a tool id). */
  weights: Record<string, number>;
  /** Tools the student closed: they no longer open by themselves (opening one by hand clears it). */
  dismissed: ToolId[];
  /** Open editor tabs and the active one. */
  tabs: string[];
  active?: string;
  /** Expanded folders in the explorer. */
  expanded: string[];
};

export const DEFAULT_LAYOUT: Layout = {
  sideView: 'explorer',
  sideWidth: 260,
  panelOpen: true,
  panelHeight: 200,
  panelTab: 'output',
  tools: [],
  weights: { code: 3, ds: 1.2, ascope: 2, docs: 2, pathplanner: 2.5 },
  dismissed: [],
  tabs: [],
  expanded: [],
};

const key = (course: string) => `frc190.ide.layout.${course}`;

function load(course: string): Layout {
  try {
    const raw = window.localStorage.getItem(key(course));
    if (!raw) return DEFAULT_LAYOUT;
    const saved = JSON.parse(raw) as Partial<Layout>;
    return { ...DEFAULT_LAYOUT, ...saved, weights: { ...DEFAULT_LAYOUT.weights, ...saved.weights } };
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
