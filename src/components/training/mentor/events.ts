import type { ActivityEvent } from './api';

/** One timeline line: a codicon, a sentence, good/bad, and lines to show when it's opened. */
export type Described = { icon: string; text: string; tone?: 'good' | 'bad'; detail?: string[] };

type Diag = { file?: string; line?: number; severity?: string; message?: string };
type Test = { name?: string; ok?: boolean; message?: string };

const str = (v: unknown) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));
const num = (v: unknown) => (typeof v === 'number' ? v : 0);
const secs = (ms: unknown) => `${Math.round(num(ms) / 100) / 10} s`;
const dur = (ms: unknown) => {
  const s = Math.round(num(ms) / 1000);
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
};
const diagLines = (d: unknown) => (Array.isArray(d) ? (d as Diag[]).map((x) => `${x.severity === 'warning' ? '⚠' : '✗'} ${x.file ?? ''}:${x.line ?? ''}  ${x.message ?? ''}`) : []);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** The groups the timeline filters by. */
export const EVENT_GROUPS: { id: string; label: string; types: string[] }[] = [
  { id: 'runs', label: 'Builds, checks, sims', types: ['build', 'check', 'sim-start', 'sim-stop', 'robot-state'] },
  { id: 'code', label: 'Code edits', types: ['edit', 'save', 'file-focus', 'file-blur', 'file-create', 'file-delete', 'file-rename', 'problems', 'reset-file', 'breakpoints'] },
  { id: 'lesson', label: 'Lesson reading', types: ['page', 'page-leave', 'toggle', 'quiz', 'find-it', 'copy', 'show-in-code'] },
  { id: 'clicks', label: 'Clicks', types: ['click', 'right-click'] },
  { id: 'ide', label: 'IDE and tools', types: ['ide-open', 'view', 'tool-open', 'tool-close', 'focus', 'visibility', 'resize', 'command', 'terminal', 'terminal-end', 'terminal-open', 'debug-start', 'debug-stop', 'editor-focus'] },
  { id: 'git', label: 'Saves to GitHub', types: ['commit', 'pull', 'conflict', 'save-error', 'update-applied'] },
  { id: 'session', label: 'Sign-ins and sandbox', types: ['signed-in', 'signed-out', 'session', 'project-open', 'sandbox'] },
];

/** In plain words, what an event says the student did (or what happened to their work). */
export function describe(e: ActivityEvent): Described {
  const d = e.data ?? {};
  switch (e.type) {
    case 'build': {
      const why = d.why === 'sim' ? ' (to simulate)' : d.why === 'debug' ? ' (to debug)' : '';
      const waited = num(d.waitedMs) >= 2000 ? `, waited ${secs(d.waitedMs)} for a slot` : '';
      return d.ok
        ? { icon: 'check', tone: 'good', text: `Build OK${why} in ${secs(d.ms)}${waited}${num(d.warnings) ? `, ${plural(num(d.warnings), 'warning')}` : ''}`, detail: diagLines(d.diagnostics) }
        : {
            icon: 'error',
            tone: 'bad',
            text: `Build failed${why}: ${num(d.errors) ? plural(num(d.errors), 'error') : 'see the output'} (${secs(d.ms)})`,
            detail: [...diagLines(d.diagnostics), ...(Array.isArray(d.output) && !num(d.errors) ? ['', ...(d.output as string[])] : [])],
          };
    }
    case 'check': {
      const tests = (d.tests as Test[] | undefined) ?? [];
      const lines = tests.map((t) => `${t.ok ? '✓' : '✗'} ${t.name ?? ''}${t.message ? `: ${t.message}` : ''}`);
      if (!d.ran) return { icon: 'beaker', tone: 'bad', text: `Check my lesson ${str(d.lesson)}: didn't compile`, detail: [...diagLines(d.diagnostics), ...((d.output as string[]) ?? [])] };
      if (!tests.length) return { icon: 'beaker', text: `Check my lesson ${str(d.lesson)}: no checks for this lesson` };
      const failed = tests.filter((t) => !t.ok).length;
      return d.ok
        ? { icon: 'pass', tone: 'good', text: `Check my lesson ${str(d.lesson)}: all ${tests.length} pass`, detail: lines }
        : { icon: 'beaker', tone: 'bad', text: `Check my lesson ${str(d.lesson)}: ${failed} of ${tests.length} don't pass`, detail: lines };
    }
    case 'sim-start':
      return { icon: 'debug-start', text: d.debug ? 'Started debugging in simulation' : 'Started the simulator' };
    case 'sim-stop':
      return d.stopped
        ? { icon: 'debug-stop', text: `Stopped the simulator after ${dur(d.ms)}`, detail: (d.output as string[]) ?? [] }
        : { icon: 'warning', tone: 'bad', text: `Simulator ${d.crashed ? 'crashed' : 'ended by itself'} after ${dur(d.ms)} (exit ${str(d.exitCode) || '?'})`, detail: (d.output as string[]) ?? [] };
    case 'robot-state':
      return { icon: 'game', text: `Driver Station: ${d.enabled ? 'enabled' : 'disabled'}, ${str(d.mode)}` };
    case 'edit': {
      const extra = [num(d.largestInsert) >= 200 ? `pasted or inserted ${num(d.largestInsert)} chars at once` : '', d.undo ? `${d.undo} undo` : '', d.redo ? `${d.redo} redo` : ''].filter(Boolean).join(', ');
      return { icon: 'edit', text: `Edited ${str(d.path)}: +${num(d.added)} −${num(d.removed)} lines, ${num(d.chars)} chars typed${extra ? ` (${extra})` : ''}` };
    }
    case 'save':
      return { icon: 'save', text: `Saved ${str(d.path)}` };
    case 'file-focus':
      return { icon: 'file-code', text: `Opened ${str(d.path)} (line ${num(d.line)} of ${num(d.lines)})` };
    case 'file-blur':
      return { icon: 'file', text: `Left ${str(d.path)} after ${dur(d.ms)}` };
    case 'file-create':
      return { icon: 'new-file', text: `Created ${(d.paths as string[]).join(', ')}` };
    case 'file-delete':
      return { icon: 'trash', text: `Deleted ${(d.paths as string[]).join(', ')}` };
    case 'file-rename':
      return { icon: 'files', text: `Renamed ${(d.files as { from?: string; to?: string }[]).map((f) => `${f.from} → ${f.to}`).join(', ')}` };
    case 'problems': {
      const files = (d.files as { path: string; errors: number; warnings: number; first?: string; line?: number }[]) ?? [];
      return {
        icon: num(d.errors) ? 'error' : 'warning',
        tone: num(d.errors) ? 'bad' : undefined,
        text: num(d.errors) || num(d.warnings) ? `Problems in VS Code: ${plural(num(d.errors), 'error')}, ${plural(num(d.warnings), 'warning')}` : 'Problems in VS Code: none',
        detail: files.map((f) => `${f.path}:${f.line ?? ''}  ${f.errors} err, ${f.warnings} warn  ${f.first ?? ''}`),
      };
    }
    case 'breakpoints':
      return { icon: 'debug-breakpoint', text: `Breakpoints: ${[...((d.added as string[]) ?? []).map((b) => `+${b}`), ...((d.removed as string[]) ?? []).map((b) => `−${b}`)].join(', ')}` };
    case 'reset-file':
      return { icon: 'discard', text: `Reset ${str(d.path)} to the start of ${str(d.lesson)}` };
    case 'page':
      return { icon: 'book', text: `Read ${str(d.title) || str(d.path)}` };
    case 'page-leave': {
      const scroll = Math.round(num(d.maxScroll) * 100);
      return { icon: 'book', text: `Left ${str(d.title) || str(d.path)}: ${dur(d.visibleMs)} in view, read ${scroll}% of the way down` };
    }
    case 'toggle':
      return { icon: d.kind === 'hint' ? 'lightbulb' : 'question', text: `${d.open ? 'Opened' : 'Closed'} ${d.kind === 'hint' ? 'a hint' : d.kind === 'why' ? 'a "Why?"' : 'a section'}: ${str(d.summary)}` };
    case 'quiz':
      return { icon: d.correct ? 'pass' : 'circle-slash', tone: d.correct ? 'good' : 'bad', text: `Quiz question ${num(d.question)}: ${d.correct ? 'right' : 'wrong'}, picked "${str(d.choice)}"`, detail: d.text ? [str(d.text)] : undefined };
    case 'find-it':
      return { icon: 'search', tone: d.right ? 'good' : 'bad', text: `Find it (${str(d.start)}): typed "${str(d.answer)}", ${d.right ? 'right' : 'wrong'}` };
    case 'copy':
      return { icon: 'copy', text: `Copied ${num(d.chars)} chars${e.src === 'lesson' ? ' from the lesson' : ''}`, detail: d.text ? str(d.text).split('\n') : undefined };
    case 'show-in-code':
      return { icon: 'go-to-file', text: `Show in my code: ${str(d.file)}` };
    case 'click':
    case 'right-click': {
      const what = [str(d.label) || `a ${str(d.tag)}`, d.role ? `(${str(d.role)})` : '', d.region ? `in ${str(d.region)}` : '', d.heading ? `under "${str(d.heading)}"` : ''].filter(Boolean).join(' ');
      return { icon: 'target', text: `${e.type === 'right-click' ? 'Right-clicked' : d.clicks ? 'Double-clicked' : 'Clicked'} ${what}${e.src === 'lesson' ? ' in the lesson' : ''} at (${num(d.x)}, ${num(d.y)})`, detail: d.href ? [str(d.href)] : undefined };
    }
    case 'ide-open':
      return { icon: 'browser', text: `Opened the IDE (${num(d.w)}×${num(d.h)} window)`, detail: [str(d.userAgent)] };
    case 'view':
      return { icon: 'layout', text: `View: ${str(d.view)} (${[d.lesson && 'lesson', d.code && 'code', d.dock && 'tools'].filter(Boolean).join(' + ') || 'nothing'})${d.narrow ? ', narrow screen' : ''}` };
    case 'tool-open':
      return { icon: 'tools', text: `${d.how === 'auto' ? 'Tool opened by itself' : 'Opened tool'}: ${str(d.tool)}` };
    case 'tool-close':
      return { icon: 'close', text: `Closed tool: ${str(d.tool)}` };
    case 'focus':
      return { icon: 'eye', text: d.where === 'away' ? 'Left the IDE tab (another window or app)' : `Focus: ${str(d.where)}` };
    case 'visibility':
      return { icon: d.visible ? 'eye' : 'eye-closed', text: d.visible ? 'Came back to the IDE tab' : 'Switched away from the IDE tab' };
    case 'resize':
      return { icon: 'screen-full', text: `Resized the window to ${num(d.w)}×${num(d.h)}` };
    case 'editor-focus':
      return { icon: 'vscode', text: d.focused ? 'VS Code focused' : 'VS Code lost focus' };
    case 'command':
      return { icon: 'terminal-cmd', text: `Ran ${str(d.id).replace(/^frc190\./, '')}${d.arg ? ` (${str(d.arg)})` : ''}` };
    case 'terminal':
      return { icon: 'terminal', text: `Terminal: ${str(d.command)}` };
    case 'terminal-end':
      return { icon: 'terminal', tone: num(d.exitCode) ? 'bad' : undefined, text: `Terminal command ended (exit ${str(d.exitCode) || '?'}): ${str(d.command)}` };
    case 'terminal-open':
      return { icon: 'terminal', text: `Opened a terminal (${str(d.name)})` };
    case 'debug-start':
      return { icon: 'debug', text: `Debugger attached: ${str(d.name)}` };
    case 'debug-stop':
      return { icon: 'debug-disconnect', text: `Debugger stopped: ${str(d.name)}` };
    case 'commit': {
      const s = d.stats as { added?: number; removed?: number; files?: { path: string; added: number; removed: number }[] } | undefined;
      return {
        icon: 'git-commit',
        text: `${d.auto ? 'Autosaved' : `Saved "${str(d.message)}"`} to GitHub${s ? `: ${plural(s.files?.length ?? 0, 'file')}, +${s.added ?? 0} −${s.removed ?? 0}` : ''}`,
        detail: s?.files?.map((f) => `+${f.added} −${f.removed}  ${f.path}`),
      };
    }
    case 'pull':
      return { icon: 'cloud-download', text: 'Pulled commits pushed from another computer' };
    case 'conflict':
      return { icon: 'git-merge', tone: 'bad', text: `Edits conflicted with a push: saved on ${str(d.branch)}` };
    case 'save-error':
      return { icon: 'error', tone: 'bad', text: `Couldn't save to GitHub: ${str(d.error)}` };
    case 'update-applied':
      return { icon: 'arrow-circle-up', text: `Applied the project update (${str(d.kind)})` };
    case 'signed-in':
      return { icon: 'sign-in', text: `Signed in as ${str(d.name)} from ${str(d.ip)}`, detail: [str(d.userAgent)] };
    case 'signed-out':
      return { icon: 'sign-out', text: 'Signed out' };
    case 'session':
      return { icon: 'person', text: str(d.text) };
    case 'project-open':
      return { icon: 'folder-opened', text: `Opened the project${d.file ? ` at ${str(d.file)}` : ''} from ${str(d.ip)}`, detail: [str(d.userAgent)] };
    case 'sandbox':
      return { icon: 'server-process', text: str(d.text), detail: (d.details as string[]) ?? undefined };
    case 'active':
      return { icon: 'pulse', text: `Active (${str(d.how)})` };
    default:
      return { icon: 'circle-small', text: `${e.type}`, detail: [JSON.stringify(d)] };
  }
}
