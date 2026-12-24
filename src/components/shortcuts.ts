/**
 * The site's and the IDE's keyboard shortcuts for the tools: Ctrl+Alt+Shift and a letter, on every
 * OS (Control, not Command, on a Mac). Nothing in VS Code, its Java extensions or the browsers uses
 * these, unlike Ctrl+Shift+<letter>. The IDE's VS Code extension binds the same keys
 * (platform/vscode-extension/package.json); keep the two in step. The full list students see is
 * docs/training/IDE_SHORTCUTS.mdx.
 */
import type { ToolId } from './training/ide/tools';

/** Tools with a key of their own (the Related tab opens from a See also link). */
export type KeyedTool = Exclude<ToolId, 'related'>;
export const TOOL_KEYS: Record<KeyedTool, string> = {
  ds: 'D',
  ascope: 'A',
  elastic: 'E',
  pathplanner: 'P',
  docs: 'H',
};

/** A tool's key, if it has one. */
export const toolKey = (id: ToolId): string | undefined => (id === 'related' ? undefined : TOOL_KEYS[id]);

/** Matches by physical key: with Alt held, `e.key` is another character on many layouts (and on a Mac). */
export const isShortcut = (e: KeyboardEvent, letter: string): boolean =>
  e.ctrlKey && e.altKey && e.shiftKey && !e.metaKey && e.code === `Key${letter}`;

const isMac = (): boolean => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** `Ctrl+Alt+Shift+H`, or `⌃⌥⇧H` on a Mac. */
export const shortcutLabel = (letter: string): string => (isMac() ? `⌃⌥⇧${letter}` : `Ctrl+Alt+Shift+${letter}`);
