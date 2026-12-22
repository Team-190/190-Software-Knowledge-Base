import * as vscode from 'vscode';

/**
 * What the student does in VS Code, for the mentors' page on the training server (its
 * activity.ts and mentor.ts): edits with a snapshot of the file about every 10 s, the files they
 * look at, saves, problems as they come and go, terminal commands, debug sessions, this
 * extension's commands, and when they're active. Batched and sent as `activity` requests over the
 * control socket. Students are told (the IDE's Welcome page) that mentors can see this.
 *
 * VS Code has no way for an extension to see every command or click inside the editor: commands
 * are only this extension's own, and clicks inside VS Code aren't recorded.
 */

type Send = (events: unknown[]) => Promise<unknown>;
type Event = { type: string; t: string; data?: Record<string, unknown> };

/** Edits to one file are gathered for this long, then sent with a snapshot. */
const EDIT_FLUSH_MS = 10_000;
const SEND_MS = 5_000;
/** Kept while the server can't be reached (it restarts for updates); older ones are dropped. */
const MAX_QUEUED = 2_000;
const MAX_SNAPSHOT_CHARS = 256 * 1024;

export function trackActivity(context: vscode.ExtensionContext, send: Send, rel: (uri: vscode.Uri) => string | undefined): { command: (id: string, args: unknown[]) => void } {
  const queue: Event[] = [];
  const push = (type: string, data?: Record<string, unknown>) => {
    queue.push({ type, t: new Date().toISOString(), ...(data ? { data } : {}) });
    if (queue.length > MAX_QUEUED) queue.splice(0, queue.length - MAX_QUEUED);
  };
  let sending = false;
  const flush = async () => {
    flushEdits(false);
    if (sending || !queue.length) return;
    sending = true;
    const batch = queue.splice(0, 200);
    try {
      await send(batch);
    } catch {
      queue.unshift(...batch); // not connected: try again next time
    } finally {
      sending = false;
    }
  };
  const timer = setInterval(() => void flush(), SEND_MS);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });

  // ---- active minutes: any typing, cursor move, scroll or focus change ---------------------------
  let lastActiveMinute = 0;
  const active = (how: string) => {
    const m = Math.floor(Date.now() / 60_000);
    if (m === lastActiveMinute) return;
    lastActiveMinute = m;
    push('active', { how });
  };

  // ---- edits: lines added and removed per file, and the file's text, every ~10 s ----------------
  type Pending = { doc: vscode.TextDocument; first: number; added: number; removed: number; chars: number; deleted: number; largestInsert: number; changes: number; undo: number; redo: number };
  const pending = new Map<string, Pending>();
  const flushEdits = (all: boolean, only?: string) => {
    const now = Date.now();
    for (const [key, p] of pending) {
      if (only && key !== only) continue;
      if (!all && !only && now - p.first < EDIT_FLUSH_MS) continue;
      pending.delete(key);
      const file = rel(p.doc.uri);
      if (!file) continue;
      const text = p.doc.getText();
      push('edit', {
        path: file,
        added: p.added,
        removed: p.removed,
        chars: p.chars,
        deleted: p.deleted,
        changes: p.changes,
        largestInsert: p.largestInsert,
        ...(p.undo ? { undo: p.undo } : {}),
        ...(p.redo ? { redo: p.redo } : {}),
        lines: p.doc.lineCount,
        ...(text.length <= MAX_SNAPSHOT_CHARS ? { snapshot: { path: file, content: text } } : {}),
      });
    }
  };
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.scheme !== 'file' || !e.contentChanges.length || !rel(e.document.uri)) return;
      active('edit');
      const key = e.document.uri.toString();
      const p = pending.get(key) ?? { doc: e.document, first: Date.now(), added: 0, removed: 0, chars: 0, deleted: 0, largestInsert: 0, changes: 0, undo: 0, redo: 0 };
      for (const c of e.contentChanges) {
        const newLines = c.text.split('\n').length - 1;
        const oldLines = c.range.end.line - c.range.start.line;
        p.added += newLines;
        p.removed += oldLines;
        p.chars += c.text.length;
        p.deleted += c.rangeLength;
        p.largestInsert = Math.max(p.largestInsert, c.text.length);
        p.changes++;
      }
      if (e.reason === vscode.TextDocumentChangeReason.Undo) p.undo++;
      if (e.reason === vscode.TextDocumentChangeReason.Redo) p.redo++;
      pending.set(key, p);
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      const file = rel(doc.uri);
      if (!file) return;
      flushEdits(false, doc.uri.toString());
      push('save', { path: file, lines: doc.lineCount });
    }),
    vscode.workspace.onDidCreateFiles((e) => {
      const files = e.files.map(rel).filter(Boolean);
      if (files.length) push('file-create', { paths: files });
    }),
    vscode.workspace.onDidDeleteFiles((e) => {
      const files = e.files.map(rel).filter(Boolean);
      if (files.length) push('file-delete', { paths: files });
    }),
    vscode.workspace.onDidRenameFiles((e) => {
      const files = e.files.map((f) => ({ from: rel(f.oldUri), to: rel(f.newUri) })).filter((f) => f.from || f.to);
      if (files.length) push('file-rename', { files });
    }),
  );

  // ---- what they look at -------------------------------------------------------------------------
  let focusedSince = Date.now();
  let focused: string | undefined;
  const focusFile = (ed: vscode.TextEditor | undefined) => {
    const file = ed && rel(ed.document.uri);
    if (file === focused) return;
    if (focused) push('file-blur', { path: focused, ms: Date.now() - focusedSince });
    focused = file;
    focusedSince = Date.now();
    if (file) push('file-focus', { path: file, line: ed!.selection.active.line + 1, lines: ed!.document.lineCount });
  };
  focusFile(vscode.window.activeTextEditor);
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((ed) => {
      active('focus');
      focusFile(ed);
    }),
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (rel(e.textEditor.document.uri)) active(e.kind === vscode.TextEditorSelectionChangeKind.Mouse ? 'mouse' : 'cursor');
    }),
    vscode.window.onDidChangeTextEditorVisibleRanges((e) => {
      if (rel(e.textEditor.document.uri)) active('scroll');
    }),
    vscode.window.onDidChangeWindowState((s) => {
      push('editor-focus', { focused: s.focused, active: s.active });
      if (s.focused) active('window');
    }),
  );

  // ---- problems (the language server's squiggles and javac's), when the counts change ------------
  let lastProblems = '';
  let problemsTimer: NodeJS.Timeout | undefined;
  context.subscriptions.push(
    vscode.languages.onDidChangeDiagnostics(() => {
      clearTimeout(problemsTimer);
      problemsTimer = setTimeout(() => {
        let errors = 0;
        let warnings = 0;
        const files: { path: string; errors: number; warnings: number; first?: string; line?: number }[] = [];
        for (const [uri, list] of vscode.languages.getDiagnostics()) {
          const file = rel(uri);
          if (!file) continue;
          const e = list.filter((d) => d.severity === vscode.DiagnosticSeverity.Error);
          const w = list.filter((d) => d.severity === vscode.DiagnosticSeverity.Warning);
          errors += e.length;
          warnings += w.length;
          if (e.length || w.length) files.push({ path: file, errors: e.length, warnings: w.length, first: (e[0] ?? w[0])?.message.slice(0, 300), line: ((e[0] ?? w[0])?.range.start.line ?? 0) + 1 });
        }
        const key = JSON.stringify([errors, warnings, files.map((f) => [f.path, f.errors, f.warnings])]);
        if (key === lastProblems) return;
        lastProblems = key;
        push('problems', { errors, warnings, files: files.slice(0, 30) });
      }, 3_000);
    }),
    { dispose: () => clearTimeout(problemsTimer) },
  );

  // ---- terminal commands (with shell integration) and debug sessions -------------------------------
  context.subscriptions.push(
    vscode.window.onDidStartTerminalShellExecution((e) => {
      active('terminal');
      push('terminal', { command: e.execution.commandLine.value.slice(0, 1000), cwd: e.execution.cwd?.fsPath });
    }),
    vscode.window.onDidEndTerminalShellExecution((e) => {
      push('terminal-end', { command: e.execution.commandLine.value.slice(0, 1000), exitCode: e.exitCode });
    }),
    vscode.window.onDidOpenTerminal((t) => push('terminal-open', { name: t.name })),
    vscode.debug.onDidStartDebugSession((s) => push('debug-start', { name: s.name, type: s.type })),
    vscode.debug.onDidTerminateDebugSession((s) => push('debug-stop', { name: s.name })),
    vscode.debug.onDidChangeBreakpoints((e) => {
      const where = (list: readonly vscode.Breakpoint[]) =>
        list.flatMap((b) => (b instanceof vscode.SourceBreakpoint && rel(b.location.uri) ? [`${rel(b.location.uri)}:${b.location.range.start.line + 1}`] : []));
      const added = where(e.added);
      const removed = where(e.removed);
      if (added.length || removed.length) push('breakpoints', { added, removed });
    }),
  );

  // Last words before VS Code goes away (a reload, the page closing).
  context.subscriptions.push({
    dispose: () => {
      flushEdits(true);
      void flush();
    },
  });

  return {
    command: (id, args) => {
      active('command');
      const arg = args.find((a) => typeof a === 'string');
      push('command', { id, ...(typeof arg === 'string' ? { arg: arg.slice(0, 200) } : {}) });
    },
  };
}
