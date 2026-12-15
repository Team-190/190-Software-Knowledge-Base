import { useEffect, useState } from 'react';

/**
 * How a docs page inside the IDE's lesson pane (LessonPane.tsx) and the IDE talk. The pane is an
 * iframe of the real page on the same site, marked by its window name, so it stays marked while the
 * student follows links inside it. docusaurus.config.ts hides the site's chrome there.
 */
const NAME = 'frc190-lesson:';
export const paneName = (course: string): string => NAME + course;

/** From the page to the IDE. */
export type PaneMessage =
  /** The page the pane shows now. */
  | { frc190: 'page'; path: string; title: string }
  /** "Show in my code". */
  | { frc190: 'show'; lesson?: string; file?: string }
  /** An API docs link: opens in the IDE's docs tab, not over the narrow lesson. */
  | { frc190: 'docs'; query: string };

/** The project whose IDE this page is a lesson pane in, or undefined on the normal site. */
export function paneCourse(): string | undefined {
  if (typeof window === 'undefined' || window.parent === window || !window.name.startsWith(NAME)) return undefined;
  return window.name.slice(NAME.length);
}

/** {@link paneCourse} for rendering: undefined during the server render and the first client one. */
export function usePaneCourse(): string | undefined {
  const [course, setCourse] = useState<string>();
  useEffect(() => setCourse(paneCourse()), []);
  return course;
}

export function tellIde(msg: PaneMessage): void {
  window.parent.postMessage(msg, window.location.origin);
}

/** The heading the reader is at, so the IDE's lesson pane can open in the same place. */
export function headingInView(): string | undefined {
  let at: string | undefined;
  for (const h of Array.from(document.querySelectorAll<HTMLElement>('article h2[id], article h3[id]'))) {
    if (h.getBoundingClientRect().top > window.innerHeight / 3) break;
    at = h.id;
  }
  return at;
}
