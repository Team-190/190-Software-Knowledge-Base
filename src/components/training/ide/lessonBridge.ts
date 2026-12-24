import { useEffect, useState } from 'react';
import type { ToolId } from './tools';

/**
 * How a docs page inside the IDE's lesson pane (LessonPane.tsx) and the IDE talk. The pane is an
 * iframe of the real page on the same site, marked by its window name, so it stays marked while the
 * student follows links inside it. docusaurus.config.ts hides the site's chrome there.
 */
const NAME = 'frc190-lesson:';
export const paneName = (course: string): string => NAME + course;
/**
 * The IDE's Related tab (RelatedPane.tsx): another page a See also box linked to, read-only. Its
 * window name marks it the same way, so the page leaves out buttons that act on the student's code.
 */
const RELATED = 'frc190-related:';
export const relatedName = (course: string): string => RELATED + course;

/** From the page to the IDE. */
export type PaneMessage =
  /** The page the pane shows now. */
  | { frc190: 'page'; path: string; title: string }
  /** "Show in my code". */
  | { frc190: 'show'; lesson?: string; file?: string }
  /** An API docs link: opens in the IDE's docs tab, not over the narrow lesson. */
  | { frc190: 'docs'; query: string }
  /** A See also link: the page opens in the IDE's Related tab, beside the lesson. */
  | { frc190: 'related'; path: string; from?: string }
  /** A lesson's Take the tour button: the IDE tour starts. */
  | { frc190: 'tour' }
  /** A tool's keyboard shortcut pressed while the lesson has focus (src/components/shortcuts.ts). */
  | { frc190: 'tool'; tool: ToolId }
  /** Check my lesson: run this lesson's tests. */
  | { frc190: 'check'; lesson: string }
  /** Something the student did on the page that a click alone doesn't say (a quiz answer): for the mentors' page. */
  | { frc190: 'track'; type: string; data?: Record<string, unknown> };

/** One test's result, by its @DisplayName. */
export type LessonTestResult = { name: string; ok: boolean; message?: string };
/** What Check my lesson found (platform/server/src/lesson-tests.ts). */
export type LessonCheckResult = { ran: boolean; ok: boolean; tests: LessonTestResult[] };

/** From the IDE to the page in its lesson pane. */
export type IdeMessage =
  | { frc190: 'checkResult'; lesson: string; result?: LessonCheckResult; error?: string }
  /** The lessons whose check has passed, sent on load and whenever it changes. */
  | { frc190: 'progress'; passed: string[] };

/** The project whose IDE this page is a lesson pane in, or undefined on the normal site. */
export function paneCourse(): string | undefined {
  if (typeof window === 'undefined' || window.parent === window || !window.name.startsWith(NAME)) return undefined;
  return window.name.slice(NAME.length);
}

/** The project whose IDE shows this page in its Related tab (read-only), or undefined. */
export function relatedCourse(): string | undefined {
  if (typeof window === 'undefined' || window.parent === window || !window.name.startsWith(RELATED)) return undefined;
  return window.name.slice(RELATED.length);
}

/** {@link relatedCourse} for rendering. */
export function useRelatedCourse(): string | undefined {
  const [course, setCourse] = useState<string>();
  useEffect(() => setCourse(relatedCourse()), []);
  return course;
}

/** Inside the IDE at all: its lesson pane or its Related tab. Links to the API docs go to the IDE's docs tab. */
export function inIde(): boolean {
  return paneCourse() !== undefined || relatedCourse() !== undefined;
}

/** {@link paneCourse} for rendering: undefined during the server render and the first client one. */
export function usePaneCourse(): string | undefined {
  const [course, setCourse] = useState<string>();
  useEffect(() => setCourse(paneCourse()), []);
  return course;
}

/** Messages from the IDE around this lesson pane (nothing on the normal site). */
export function useIdeMessages(fn: (msg: IdeMessage) => void): void {
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== window.parent || e.origin !== window.location.origin) return;
      const msg = e.data as IdeMessage;
      if (msg && typeof msg === 'object' && typeof msg.frc190 === 'string') fn(msg);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [fn]);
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

/** Tells the IDE about something the student did on this lesson page (nothing on the normal site). */
export function trackInIde(type: string, data?: Record<string, unknown>): void {
  if (paneCourse()) tellIde({ frc190: 'track', type, data });
}
