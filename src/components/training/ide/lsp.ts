import type { Monaco } from '@monaco-editor/react';
import type { editor, IDisposable, IRange, languages, Uri } from 'monaco-editor';
import { JAVA_LANG } from './javaSyntax';

/**
 * A small Language Server Protocol client that plugs Eclipse JDT LS (running next to the
 * student's code on the training server; platform/server/src/lsp.ts) into Monaco's own provider
 * APIs: completion with auto-imports, hover, signature help, go to definition (into library
 * classes too), references, highlights, rename, quick fixes, formatting, live errors and semantic
 * highlighting. It's what the Java extension does inside VS Code, minus everything we don't show.
 *
 * Files are addressed as file:///workspace/<path> (the server rewrites that to wherever the code
 * really is). Library classes come back as jdt:// URIs, opened read-only.
 */

export const WORKSPACE_URI = 'file:///workspace/';

export function modelPath(path: string): string {
  return path.startsWith('jdt://') ? path : `${WORKSPACE_URI}${path}`;
}

/** Workspace-relative path for a file URI, or undefined for anything else (libraries). */
export function relPath(uri: string): string | undefined {
  return uri.startsWith(WORKSPACE_URI) ? decodeURIComponent(uri.slice(WORKSPACE_URI.length)) : undefined;
}

/** "XRPMotor.java" etc. for a jdt://contents/<jar>/<package>/<Class>.class?... URI. */
export function libraryLabel(uri: string): { name: string; pkg: string; jar: string } {
  const [, rest = ''] = /^jdt:\/\/contents\/(.*?)(\?|$)/.exec(uri) ?? [];
  const parts = rest.split('/').map((p) => decodeURIComponent(p));
  const cls = (parts.pop() ?? 'Library').replace(/\.class$/, '.java');
  return { name: cls, pkg: parts.slice(1).join('/'), jar: parts[0] ?? '' };
}

export type LspStatus = { state: 'starting' | 'ready' | 'error' | 'off'; message: string };

/** A live problem from the language server, for the Problems panel. */
export type LiveDiagnostic = { file: string; line: number; column: number; severity: 'error' | 'warning'; message: string };

type LspDiagnostic = { range: LspRange; severity?: number; message: string; code?: string | number; tags?: number[] };

export type LspCallbacks = {
  onStatus: (s: LspStatus) => void;
  /** Go to a place: a workspace file (path) or a library class (jdt URI with its source). */
  open: (target: { path: string; line: number; column: number }) => void;
  /** Contents of a workspace file that has no model yet (for cross-file rename/fixes). */
  readFile: (path: string) => Promise<string | undefined>;
  /** A workspace model was changed by the language server (rename, quick fix) rather than typing. */
  onEdited: (path: string, text: string) => void;
  isWritable: (path: string) => boolean;
  /** All current errors and warnings, in every file (open or not). */
  onDiagnostics: (all: LiveDiagnostic[]) => void;
};

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };
type LspRange = { start: { line: number; character: number }; end: { line: number; character: number } };
type LspTextEdit = { range: LspRange; newText: string };
type LspLocation = { uri: string; range: LspRange };
type LspWorkspaceEdit = {
  changes?: Record<string, LspTextEdit[]>;
  documentChanges?: ({ textDocument: { uri: string }; edits: LspTextEdit[] } | { kind: string })[];
};
type LspCommand = { title: string; command: string; arguments?: unknown[] };
type LspMarkup = string | { kind?: string; language?: string; value: string };

const SEMANTIC_RETRY_MS = 1500;

export class JavaLsp {
  private ws?: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private readonly disposables: IDisposable[] = [];
  private readonly docs = new Map<string, { version: number; sub: IDisposable }>();
  private ready = false;
  /** `initialized` was sent: documents may be opened. */
  private inited = false;
  private readonly diagStore = new Map<string, LspDiagnostic[]>();
  private closed = false;
  private retries = 0;
  private legend: { tokenTypes: string[]; tokenModifiers: string[] } = { tokenTypes: [], tokenModifiers: [] };
  private readonly semanticChanged: ((e: void) => void)[] = [];
  /** Edits we apply ourselves, so they aren't echoed back as typing. */
  private applying = false;

  constructor(
    private readonly url: string,
    private readonly monaco: Monaco,
    private readonly cb: LspCallbacks,
  ) {}

  /**
   * Leaving the page (or Chrome parking it in its back/forward cache) must free the server's
   * language server, which holds hundreds of MB: close the socket, and reconnect if the page comes back.
   */
  private readonly onPageHide = () => {
    this.suspended = true;
    this.ws?.close(1000, 'page hidden');
  };
  private readonly onPageShow = (e: PageTransitionEvent) => {
    if (!this.suspended || this.closed) return;
    this.suspended = false;
    if (e.persisted) this.connect();
  };
  private suspended = false;

  start(): void {
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
    this.registerProviders();
    this.disposables.push(
      this.monaco.editor.onDidCreateModel((m) => this.track(m)),
      this.monaco.editor.onWillDisposeModel((m) => this.untrack(m)),
      this.monaco.editor.registerEditorOpener({
        openCodeEditor: (_source, resource, selectionOrPosition) => {
          const uri = resource.toString(true);
          const pos = selectionOrPosition && 'startLineNumber' in selectionOrPosition
            ? { line: selectionOrPosition.startLineNumber, column: selectionOrPosition.startColumn }
            : selectionOrPosition && 'lineNumber' in selectionOrPosition
              ? { line: selectionOrPosition.lineNumber, column: selectionOrPosition.column }
              : { line: 1, column: 1 };
          const path = relPath(uri) ?? this.jdtOriginal(resource);
          if (!path) return false;
          this.cb.open({ path, ...pos });
          return true;
        },
      }),
    );
    this.connect();
  }

  dispose(): void {
    this.closed = true;
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
    for (const d of this.disposables.splice(0)) d.dispose();
    for (const { sub } of this.docs.values()) sub.dispose();
    this.docs.clear();
    this.ws?.close();
    for (const m of this.monaco.editor.getModels()) this.monaco.editor.setModelMarkers(m, 'java', []);
    this.diagStore.clear();
    this.cb.onDiagnostics([]);
  }

  // ---- transport ------------------------------------------------------------------------------

  private connect(): void {
    this.ready = false;
    this.inited = false;
    this.cb.onStatus({ state: 'starting', message: 'Java: Starting…' });
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => void this.initialize();
    ws.onmessage = (ev) => this.onMessage(JSON.parse(String(ev.data)));
    ws.onclose = (ev) => {
      if (this.ws !== ws) return;
      this.ready = false;
      this.inited = false;
      for (const p of this.pending.values()) p.reject(new Error('language server disconnected'));
      this.pending.clear();
      for (const { sub } of this.docs.values()) sub.dispose();
      this.docs.clear();
      if (this.closed || this.suspended) return;
      if (ev.code === 4404) return this.cb.onStatus({ state: 'off', message: 'Java: IntelliSense off' });
      if (ev.code === 4000) return this.cb.onStatus({ state: 'off', message: 'Java: open in another tab' });
      this.retries++;
      if (this.retries > 5) return this.cb.onStatus({ state: 'error', message: 'Java: Language server stopped' });
      this.cb.onStatus({ state: 'error', message: 'Java: Reconnecting…' });
      setTimeout(() => !this.closed && this.connect(), 2000 * this.retries);
    };
  }

  private send(msg: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ jsonrpc: '2.0', ...msg }));
  }

  private request<T>(method: string, params: unknown): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.send({ id, method, params });
    });
  }

  private notify(method: string, params: unknown): void {
    this.send({ method, params });
  }

  private onMessage(msg: { id?: number; method?: string; params?: any; result?: unknown; error?: { message: string } }): void {
    if (msg.id !== undefined && !msg.method) {
      const p = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(msg.error.message));
      else p?.resolve(msg.result);
      return;
    }
    if (msg.method && msg.id !== undefined) {
      void this.onServerRequest(msg.method, msg.params).then(
        (result) => this.send({ id: msg.id, result: result ?? null }),
        (err: Error) => this.send({ id: msg.id, error: { code: -32603, message: err.message } }),
      );
      return;
    }
    switch (msg.method) {
      case 'language/status':
        if (msg.params.type === 'ServiceReady') {
          this.ready = true;
          this.retries = 0;
          this.cb.onStatus({ state: 'ready', message: 'Java: Ready' });
          for (const f of this.semanticChanged) f();
          void this.recheckAfterFirstBuild();
        } else if (msg.params.type === 'Starting' && !this.ready) {
          const step = String(msg.params.message ?? '').replace(/^Starting Java Language Server\s*-?\s*/, '');
          this.cb.onStatus({ state: 'starting', message: `Java: ${step || 'Starting…'}` });
        } else if (msg.params.type === 'Error') {
          this.cb.onStatus({ state: 'error', message: `Java: ${msg.params.message}` });
        }
        break;
      case 'textDocument/publishDiagnostics':
        this.setDiagnostics(msg.params.uri, msg.params.diagnostics);
        break;
      default:
        break; // window/logMessage, progress, telemetry: nothing for students
    }
  }

  private async onServerRequest(method: string, params: any): Promise<unknown> {
    switch (method) {
      case 'workspace/applyEdit':
        return { applied: await this.applyWorkspaceEdit(params.edit) };
      case 'workspace/configuration':
        return (params.items as unknown[]).map(() => null);
      case 'client/registerCapability':
      case 'client/unregisterCapability':
      case 'window/workDoneProgress/create':
        return null;
      case 'window/showMessageRequest':
        return null;
      default:
        return null;
    }
  }

  private async initialize(): Promise<void> {
    const result = await this.request<{ capabilities: any }>('initialize', {
      processId: null,
      rootUri: 'file:///workspace',
      clientInfo: { name: 'FRC 190 Training IDE' },
      capabilities: {
        workspace: {
          applyEdit: true,
          workspaceEdit: { documentChanges: true },
          configuration: true,
          didChangeWatchedFiles: { dynamicRegistration: false },
        },
        textDocument: {
          synchronization: { didSave: true, dynamicRegistration: false },
          completion: {
            completionItem: { snippetSupport: true, documentationFormat: ['markdown', 'plaintext'], resolveSupport: { properties: ['documentation', 'detail', 'additionalTextEdits'] }, insertReplaceSupport: true, labelDetailsSupport: true },
            contextSupport: true,
          },
          hover: { contentFormat: ['markdown', 'plaintext'] },
          signatureHelp: { signatureInformation: { documentationFormat: ['markdown', 'plaintext'], parameterInformation: { labelOffsetSupport: true } } },
          definition: { linkSupport: false },
          references: {},
          documentHighlight: {},
          rename: { prepareSupport: true },
          codeAction: { codeActionLiteralSupport: { codeActionKind: { valueSet: ['', 'quickfix', 'refactor', 'source', 'source.organizeImports'] } }, resolveSupport: { properties: ['edit'] } },
          formatting: {},
          publishDiagnostics: { relatedInformation: false, tagSupport: { valueSet: [1, 2] } },
          semanticTokens: { requests: { full: true }, tokenTypes: [], tokenModifiers: [], formats: ['relative'] },
        },
      },
      initializationOptions: {},
    });
    const legend = result.capabilities.semanticTokensProvider?.legend;
    if (legend) this.legend = legend;
    this.notify('initialized', {});
    this.inited = true;
    for (const m of this.monaco.editor.getModels()) this.track(m);
  }

  // ---- documents ------------------------------------------------------------------------------

  private isJavaFile(m: editor.ITextModel): boolean {
    const uri = m.uri.toString(true);
    return uri.startsWith(WORKSPACE_URI) && uri.endsWith('.java');
  }

  private track(m: editor.ITextModel): void {
    if (!this.isJavaFile(m) || !this.inited || this.ws?.readyState !== WebSocket.OPEN) return;
    const uri = m.uri.toString(true);
    if (this.docs.has(uri)) return;
    this.applyMarkers(uri);
    const sub = m.onDidChangeContent((e) => {
      const d = this.docs.get(uri);
      if (!d) return;
      d.version = m.getVersionId();
      this.notify('textDocument/didChange', {
        textDocument: { uri, version: d.version },
        contentChanges: e.changes.map((c) => ({ range: toLspRange(c.range), rangeLength: c.rangeLength, text: c.text })),
      });
      const path = relPath(uri);
      // Typing goes through the editor's own onChange; this catches edits from rename/quick fixes
      // to files that aren't the one on screen.
      if (path && this.applying) this.cb.onEdited(path, m.getValue());
    });
    this.docs.set(uri, { version: m.getVersionId(), sub });
    this.notify('textDocument/didOpen', { textDocument: { uri, languageId: 'java', version: m.getVersionId(), text: m.getValue() } });
  }

  private untrack(m: editor.ITextModel): void {
    const uri = m.uri.toString(true);
    const d = this.docs.get(uri);
    if (!d) return;
    d.sub.dispose();
    this.docs.delete(uri);
    this.notify('textDocument/didClose', { textDocument: { uri } });
  }

  /**
   * JDT LS checks the files open during its import before its first build has run the annotation
   * processors, so AdvantageKit's *AutoLogged classes stay "cannot be resolved" until the student
   * edits that file. Once that build is done, open each file again so it's checked against them.
   */
  private async recheckAfterFirstBuild(): Promise<void> {
    const ws = this.ws;
    await this.request('java/buildWorkspace', false).catch(() => undefined);
    if (this.ws !== ws || !this.inited) return;
    for (const m of this.monaco.editor.getModels()) {
      const uri = m.uri.toString(true);
      if (!this.docs.has(uri)) continue;
      this.notify('textDocument/didClose', { textDocument: { uri } });
      this.notify('textDocument/didOpen', { textDocument: { uri, languageId: 'java', version: m.getVersionId(), text: m.getValue() } });
    }
  }

  /** The file was written on the server (debounced save). */
  didSave(path: string): void {
    const uri = modelPath(path);
    if (this.docs.has(uri)) this.notify('textDocument/didSave', { textDocument: { uri } });
  }

  /** Files appeared or disappeared outside the editor (new file, delete, git pull). */
  filesChanged(changes: { path: string; type: 'created' | 'changed' | 'deleted' }[]): void {
    const kind = { created: 1, changed: 2, deleted: 3 } as const;
    this.notify('workspace/didChangeWatchedFiles', { changes: changes.map((c) => ({ uri: modelPath(c.path), type: kind[c.type] })) });
  }

  // ---- diagnostics ----------------------------------------------------------------------------

  private setDiagnostics(uri: string, diags: LspDiagnostic[]): void {
    // The lesson TODOs are "tasks" in JDT; VS Code shows them in Problems only on request.
    const kept = diags.filter((d) => !(d.severity === 3 && /^TODO/.test(d.message)));
    if (kept.length) this.diagStore.set(uri, kept);
    else this.diagStore.delete(uri);
    this.applyMarkers(uri);
    const all: LiveDiagnostic[] = [];
    for (const [u, list] of this.diagStore) {
      const file = relPath(u);
      if (!file) continue;
      for (const d of list) {
        if (d.severity !== 1 && d.severity !== 2) continue;
        all.push({ file, line: d.range.start.line + 1, column: d.range.start.character + 1, severity: d.severity === 1 ? 'error' : 'warning', message: d.message });
      }
    }
    this.cb.onDiagnostics(all);
  }

  private applyMarkers(uri: string): void {
    const diags = this.diagStore.get(uri) ?? [];
    const m = this.monaco.editor.getModels().find((x) => x.uri.toString(true) === uri);
    if (!m) return;
    const sev = this.monaco.MarkerSeverity;
    this.monaco.editor.setModelMarkers(
      m,
      'java',
      diags.map((d) => ({
          ...fromLspRange(d.range),
          message: d.message,
          code: d.code !== undefined ? String(d.code) : undefined,
          source: 'Java',
          severity: d.severity === 1 ? sev.Error : d.severity === 2 ? sev.Warning : d.severity === 3 ? sev.Info : sev.Hint,
          tags: d.tags?.map((t) => (t === 1 ? this.monaco.MarkerTag.Unnecessary : this.monaco.MarkerTag.Deprecated)),
        })),
    );
  }

  // ---- providers ------------------------------------------------------------------------------

  private uriOf(model: editor.ITextModel): string {
    return this.jdtOriginal(model.uri) ?? model.uri.toString(true);
  }

  /** Library models keep their original jdt:// string (Monaco's Uri re-encodes it). */
  private readonly jdtUris = new Map<string, string>();
  private jdtOriginal(uri: Uri): string | undefined {
    return this.jdtUris.get(uri.toString());
  }

  /** Makes sure a model exists for a location so Monaco can peek/open it. */
  private async ensureModel(uri: string): Promise<Uri | undefined> {
    const monaco = this.monaco;
    if (uri.startsWith('jdt://')) {
      const muri = monaco.Uri.parse(uri);
      this.jdtUris.set(muri.toString(), uri);
      if (!monaco.editor.getModel(muri)) {
        const text = await this.request<string>('java/classFileContents', { uri }).catch(() => undefined);
        monaco.editor.createModel(text ?? '// Source not available for this class.', JAVA_LANG, muri);
      }
      return muri;
    }
    const path = relPath(uri);
    if (!path) return undefined;
    const muri = monaco.Uri.parse(modelPath(path));
    if (!monaco.editor.getModel(muri)) {
      const text = await this.cb.readFile(path);
      if (text === undefined) return undefined;
      monaco.editor.createModel(text, path.endsWith('.java') ? JAVA_LANG : undefined, muri);
    }
    return muri;
  }

  private async toLocations(result: LspLocation | LspLocation[] | null): Promise<languages.Location[]> {
    const list = !result ? [] : Array.isArray(result) ? result : [result];
    const out: languages.Location[] = [];
    for (const l of list) {
      const uri = await this.ensureModel(l.uri);
      if (uri) out.push({ uri, range: fromLspRange(l.range) });
    }
    return out;
  }

  private registerProviders(): void {
    const monaco = this.monaco;
    const lang = JAVA_LANG;
    const live = () => this.ready || this.ws?.readyState === WebSocket.OPEN;
    const pos = (model: editor.ITextModel, p: { lineNumber: number; column: number }) => ({
      textDocument: { uri: this.uriOf(model) },
      position: { line: p.lineNumber - 1, character: p.column - 1 },
    });
    const K = monaco.languages.CompletionItemKind;
    // LSP CompletionItemKind (1-based) -> Monaco.
    const kinds = [K.Text, K.Text, K.Method, K.Function, K.Constructor, K.Field, K.Variable, K.Class, K.Interface, K.Module, K.Property, K.Unit, K.Value, K.Enum, K.Keyword, K.Snippet, K.Color, K.File, K.Reference, K.Folder, K.EnumMember, K.Constant, K.Struct, K.Event, K.Operator, K.TypeParameter];

    type Item = languages.CompletionItem & { lsp: any };
    const toItem = (it: any, model: editor.ITextModel, position: { lineNumber: number; column: number }): Item => {
      const word = model.getWordUntilPosition(position);
      const fallback = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
      const te = it.textEdit;
      const range: languages.CompletionItem['range'] = te
        ? 'insert' in te
          ? { insert: fromLspRange(te.insert), replace: fromLspRange(te.replace) }
          : fromLspRange(te.range)
        : fallback;
      return {
        lsp: it,
        label: it.labelDetails ? { label: it.label, detail: it.labelDetails.detail, description: it.labelDetails.description } : it.label,
        kind: kinds[it.kind ?? 1] ?? K.Text,
        detail: it.detail,
        documentation: markdown(it.documentation),
        sortText: it.sortText,
        filterText: it.filterText,
        preselect: it.preselect,
        insertText: te?.newText ?? it.insertText ?? it.label,
        insertTextRules: it.insertTextFormat === 2 ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
        range,
        additionalTextEdits: it.additionalTextEdits?.map(toMonacoEdit),
        command: it.command?.command === 'editor.action.triggerParameterHints' ? { id: 'editor.action.triggerParameterHints', title: '' } : undefined,
        tags: it.tags?.includes(1) || it.deprecated ? [monaco.languages.CompletionItemTag.Deprecated] : undefined,
      };
    };

    this.disposables.push(
      monaco.languages.registerCompletionItemProvider(lang, {
        triggerCharacters: ['.', '@', '#', '*', ' '],
        provideCompletionItems: async (model, position, context) => {
          if (!live() || !this.docs.has(this.uriOf(model))) return { suggestions: [] };
          const r = await this.request<any>('textDocument/completion', {
            ...pos(model, position),
            context: { triggerKind: context.triggerKind + 1, triggerCharacter: context.triggerCharacter },
          }).catch(() => null);
          const items: any[] = Array.isArray(r) ? r : (r?.items ?? []);
          return { suggestions: items.map((it) => toItem(it, model, position)), incomplete: Boolean(r?.isIncomplete) };
        },
        resolveCompletionItem: async (item) => {
          const it = (item as Item).lsp;
          const r = await this.request<any>('completionItem/resolve', it).catch(() => undefined);
          if (!r) return item;
          return {
            ...item,
            detail: r.detail ?? item.detail,
            documentation: markdown(r.documentation) ?? item.documentation,
            additionalTextEdits: r.additionalTextEdits?.map(toMonacoEdit) ?? item.additionalTextEdits,
          };
        },
      }),

      monaco.languages.registerHoverProvider(lang, {
        provideHover: async (model, position) => {
          if (!live()) return null;
          const r = await this.request<any>('textDocument/hover', pos(model, position)).catch(() => null);
          if (!r?.contents) return null;
          const parts: LspMarkup[] = Array.isArray(r.contents) ? r.contents : [r.contents];
          const contents = parts.map(markdown).filter((x): x is { value: string } => Boolean(x?.value));
          return { contents, range: r.range ? fromLspRange(r.range) : undefined };
        },
      }),

      monaco.languages.registerSignatureHelpProvider(lang, {
        signatureHelpTriggerCharacters: ['(', ','],
        signatureHelpRetriggerCharacters: [')'],
        provideSignatureHelp: async (model, position) => {
          if (!live()) return null;
          const r = await this.request<any>('textDocument/signatureHelp', pos(model, position)).catch(() => null);
          if (!r?.signatures?.length) return null;
          return {
            value: {
              activeSignature: r.activeSignature ?? 0,
              activeParameter: r.activeParameter ?? 0,
              signatures: r.signatures.map((s: any) => ({
                label: s.label,
                documentation: markdown(s.documentation),
                parameters: (s.parameters ?? []).map((p: any) => ({ label: p.label, documentation: markdown(p.documentation) })),
                activeParameter: s.activeParameter,
              })),
            },
            dispose: () => undefined,
          };
        },
      }),

      monaco.languages.registerDefinitionProvider(lang, {
        provideDefinition: async (model, position) => {
          if (!live()) return null;
          return this.toLocations(await this.request<any>('textDocument/definition', pos(model, position)).catch(() => null));
        },
      }),

      monaco.languages.registerTypeDefinitionProvider(lang, {
        provideTypeDefinition: async (model, position) => {
          if (!live()) return null;
          return this.toLocations(await this.request<any>('textDocument/typeDefinition', pos(model, position)).catch(() => null));
        },
      }),

      monaco.languages.registerImplementationProvider(lang, {
        provideImplementation: async (model, position) => {
          if (!live()) return null;
          return this.toLocations(await this.request<any>('textDocument/implementation', pos(model, position)).catch(() => null));
        },
      }),

      monaco.languages.registerReferenceProvider(lang, {
        provideReferences: async (model, position, context) => {
          if (!live()) return null;
          return this.toLocations(
            await this.request<any>('textDocument/references', { ...pos(model, position), context: { includeDeclaration: context.includeDeclaration } }).catch(() => null),
          );
        },
      }),

      monaco.languages.registerDocumentHighlightProvider(lang, {
        provideDocumentHighlights: async (model, position) => {
          if (!live()) return null;
          const r = await this.request<any[]>('textDocument/documentHighlight', pos(model, position)).catch(() => null);
          return (r ?? []).map((h) => ({ range: fromLspRange(h.range), kind: (h.kind ?? 1) - 1 }));
        },
      }),

      monaco.languages.registerRenameProvider(lang, {
        provideRenameEdits: async (model, position, newName) => {
          const r = await this.request<LspWorkspaceEdit>('textDocument/rename', { ...pos(model, position), newName });
          return this.toMonacoWorkspaceEdit(r);
        },
        resolveRenameLocation: async (model, position) => {
          const r = await this.request<any>('textDocument/prepareRename', pos(model, position)).catch(() => null);
          if (!r) return { range: new monaco.Range(1, 1, 1, 1), text: '', rejectReason: "This element can't be renamed." };
          const range = fromLspRange(r.range ?? r);
          return { range, text: r.placeholder ?? model.getValueInRange(range) };
        },
      }),

      monaco.languages.registerCodeActionProvider(lang, {
        provideCodeActions: async (model, range, context) => {
          if (!live()) return { actions: [], dispose: () => undefined };
          const markers = context.markers.filter((m) => m.owner === 'java' || m.source === 'Java');
          const r = await this.request<any[]>('textDocument/codeAction', {
            textDocument: { uri: this.uriOf(model) },
            range: toLspRange(range),
            context: {
              diagnostics: markers.map((m) => ({ range: toLspRange(m), message: m.message, severity: 1, code: typeof m.code === 'string' ? m.code : m.code?.value, source: 'Java' })),
              only: context.only ? [context.only] : undefined,
              triggerKind: context.trigger,
            },
          }).catch(() => null);
          const actions: languages.CodeAction[] = [];
          for (const a of r ?? []) {
            const isCommand = typeof a.command === 'string';
            const cmd: LspCommand | undefined = isCommand ? a : a.command;
            actions.push({
              title: a.title,
              kind: isCommand ? 'quickfix' : a.kind,
              isPreferred: a.isPreferred,
              diagnostics: markers,
              edit: !isCommand && a.edit ? await this.toMonacoWorkspaceEdit(a.edit) : undefined,
              command: cmd ? { id: 'frc190.lsp.execute', title: cmd.title, arguments: [cmd] } : undefined,
            });
          }
          return { actions, dispose: () => undefined };
        },
      }),

      monaco.editor.registerCommand('frc190.lsp.execute', (_accessor, cmd: LspCommand) => void this.executeCommand(cmd)),

      monaco.languages.registerDocumentFormattingEditProvider(lang, {
        provideDocumentFormattingEdits: async (model, options) => {
          const r = await this.request<LspTextEdit[]>('textDocument/formatting', {
            textDocument: { uri: this.uriOf(model) },
            options: { tabSize: options.tabSize, insertSpaces: options.insertSpaces },
          }).catch(() => null);
          return (r ?? []).map(toMonacoEdit);
        },
      }),

      monaco.languages.registerDocumentSemanticTokensProvider(lang, {
        onDidChange: (listener) => {
          this.semanticChanged.push(listener);
          return { dispose: () => this.semanticChanged.splice(this.semanticChanged.indexOf(listener), 1) };
        },
        getLegend: () => this.legend,
        provideDocumentSemanticTokens: async (model) => {
          if (!this.ready || !this.legend.tokenTypes.length) {
            // Not ready: ask again shortly (Monaco keeps the Monarch colors meanwhile).
            setTimeout(() => this.semanticChanged.forEach((f) => f()), SEMANTIC_RETRY_MS);
            return null;
          }
          const r = await this.request<{ data: number[] } | null>('textDocument/semanticTokens/full', { textDocument: { uri: this.uriOf(model) } }).catch(() => null);
          return r ? { data: new Uint32Array(r.data) } : null;
        },
        releaseDocumentSemanticTokens: () => undefined,
      }),
    );
  }

  /** JDT LS sends some fixes as commands it wants run (often an edit to apply). */
  private async executeCommand(cmd: LspCommand): Promise<void> {
    if (cmd.command === 'java.apply.workspaceEdit' && cmd.arguments?.[0]) {
      await this.applyWorkspaceEdit(cmd.arguments[0] as LspWorkspaceEdit);
      return;
    }
    await this.request('workspace/executeCommand', { command: cmd.command, arguments: cmd.arguments }).catch(() => undefined);
  }

  private async toMonacoWorkspaceEdit(edit: LspWorkspaceEdit): Promise<languages.WorkspaceEdit> {
    const edits: languages.IWorkspaceTextEdit[] = [];
    for (const [uri, list] of this.editsByUri(edit)) {
      const path = relPath(uri);
      if (path && !this.cb.isWritable(path)) continue;
      const muri = await this.ensureModel(uri);
      if (!muri) continue;
      const model = this.monaco.editor.getModel(muri);
      for (const e of list) edits.push({ resource: muri, textEdit: toMonacoEdit(e), versionId: model?.getVersionId() });
      this.watchApplied(muri);
    }
    return { edits };
  }

  /** Persists edits Monaco applies to files that aren't on screen (cross-file rename, fixes). */
  private watchApplied(muri: Uri): void {
    const model = this.monaco.editor.getModel(muri);
    const path = relPath(muri.toString(true));
    if (!model || !path) return;
    const sub = model.onDidChangeContent(() => {
      sub.dispose();
      setTimeout(() => this.cb.onEdited(path, model.getValue()), 0);
    });
    setTimeout(() => sub.dispose(), 5000);
  }

  private editsByUri(edit: LspWorkspaceEdit): [string, LspTextEdit[]][] {
    if (edit.documentChanges) {
      return edit.documentChanges
        .filter((c): c is { textDocument: { uri: string }; edits: LspTextEdit[] } => 'textDocument' in c)
        .map((c) => [c.textDocument.uri, c.edits]);
    }
    return Object.entries(edit.changes ?? {});
  }

  private async applyWorkspaceEdit(edit: LspWorkspaceEdit): Promise<boolean> {
    let ok = true;
    for (const [uri, list] of this.editsByUri(edit)) {
      const path = relPath(uri);
      if (!path || !this.cb.isWritable(path)) {
        ok = false;
        continue;
      }
      const muri = await this.ensureModel(uri);
      const model = muri && this.monaco.editor.getModel(muri);
      if (!model) {
        ok = false;
        continue;
      }
      this.applying = true;
      try {
        model.pushEditOperations([], list.map((e) => ({ range: fromLspRange(e.range), text: e.newText })), () => null);
        model.pushStackElement();
      } finally {
        this.applying = false;
      }
    }
    return ok;
  }
}

function fromLspRange(r: LspRange): IRange {
  return { startLineNumber: r.start.line + 1, startColumn: r.start.character + 1, endLineNumber: r.end.line + 1, endColumn: r.end.character + 1 };
}

function toLspRange(r: IRange): LspRange {
  return { start: { line: r.startLineNumber - 1, character: r.startColumn - 1 }, end: { line: r.endLineNumber - 1, character: r.endColumn - 1 } };
}

function toMonacoEdit(e: LspTextEdit): languages.TextEdit {
  return { range: fromLspRange(e.range), text: e.newText };
}

/** LSP markup (MarkupContent / MarkedString) -> Monaco markdown. */
function markdown(m: LspMarkup | undefined): { value: string; isTrusted?: boolean } | undefined {
  if (!m) return undefined;
  if (typeof m === 'string') return { value: m };
  // jdt:// links in Javadoc can't be followed from a hover; show their text only.
  const value = m.language ? `\`\`\`${m.language}\n${m.value}\n\`\`\`` : m.value.replace(/\[([^\]]*)\]\((?:jdt|file):[^)]*\)/g, '$1');
  return { value };
}
