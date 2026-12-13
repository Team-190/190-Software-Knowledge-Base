import { useCallback, useEffect, useState } from 'react';
import type { ToolId } from './tools';

/**
 * The /ide page's arrangement around VS Code, kept per project in localStorage (VS Code keeps its
 * own layout: tabs, sidebar, panel).
 */
export type Layout = {
  /** Open tool panes, left to right, beside VS Code. */
  tools: ToolId[];
  /** Flex weight per group ('code' is VS Code, or a tool id). */
  weights: Record<string, number>;
  /** Tools the student closed: they no longer open by themselves (opening one by hand clears it). */
  dismissed: ToolId[];
};

export const DEFAULT_LAYOUT: Layout = {
  tools: [],
  weights: { code: 3, ds: 1.2, ascope: 2, docs: 2, pathplanner: 2.5 },
  dismissed: [],
};

const key = (course: string) => `frc190.ide.layout.${course}`;

function load(course: string): Layout {
  try {
    const raw = window.localStorage.getItem(key(course));
    if (!raw) return DEFAULT_LAYOUT;
    const saved = JSON.parse(raw) as Partial<Layout>;
    return {
      tools: Array.isArray(saved.tools) ? saved.tools : DEFAULT_LAYOUT.tools,
      weights: { ...DEFAULT_LAYOUT.weights, ...saved.weights },
      dismissed: Array.isArray(saved.dismissed) ? saved.dismissed : DEFAULT_LAYOUT.dismissed,
    };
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
