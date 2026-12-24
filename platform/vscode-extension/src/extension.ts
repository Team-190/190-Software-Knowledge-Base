import * as net from 'node:net';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { trackActivity } from './activity';

/**
 * The FRC 190 training server's side of VS Code. It runs in the student's code-server (inside their
 * runner container) and talks to the server over a unix socket ($FRC190_CONTROL), one JSON message
 * per line. The protocol's other end is platform/server/src/control.ts.
 */

type ToolId = 'ds' | 'ascope' | 'elastic' | 'pathplanner' | 'docs';
type Diagnostic = { file: string; line: number; column: number; severity: 'error' | 'warning'; message: string };
/** A waiting update PR: build files (toolchain) or the lesson files the student hasn't changed. */
type Update = { url: string; title: string; kind?: 'toolchain' | 'lessons' | 'courses' };
type Hello = {
  type: 'hello';
  /** runtime: a robot project (build, simulate) or a plain Java program (course.json "runtime": "java": Run in a terminal). */
  project: { id: string; kind: 'course' | 'team'; title: string; repo: string; branch: string; runtime?: 'robot' | 'java'; mainClass?: string };
  lessons: { id: string; title: string; blocks?: string[] }[];
  simRunning: boolean;
  hasPaths: boolean;
  toolchainUpdate?: Update;
  conflictBranch?: string;
  /** What the training server runs, one line per part. */
  versions?: string[];
};
type ServerEvent =
  | Hello
  | { type: 'output'; stream: 'stdout' | 'stderr'; text: string }
  | { type: 'status'; state: 'building' | 'built' | 'build-failed' | 'sim-starting' | 'sim-running' | 'sim-stopped' }
  | { type: 'diagnostics'; diagnostics: Diagnostic[] }
  | { type: 'openFile'; path: string; line?: number; find?: string }
  | { type: 'toolchainUpdate'; update?: Update }
  | { type: 'conflict'; branch?: string }
  | { type: 'git'; event: string; detail?: string }
  /** The sandbox moves to a newer image (an update): VS Code restarts, the IDE page reloads it. */
  | { type: 'sandbox'; event: 'restarting' | 'restarted'; seconds?: number }
  /** The IDE tour (the page around VS Code) shows a part of VS Code: platform/server `TourAction`. */
  | { type: 'tour'; action: string; file?: string };
type Reply = { id: number; ok: boolean; result?: unknown; error?: string };

/** The robot program died: GradleRIO's sim prints one of these first. */
const ROBOT_CRASH = /The robot program quit unexpectedly|Unhandled exception/;
/** JDWP's ready line, when the sim was started for debugging. */
const JDWP_READY = /Listening for transport dt_socket at address: (\d+)/;

class Control {
  private sock?: net.Socket;
  private buf = '';
  private nextId = 1;
  private readonly waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private disposed = false;
  connected = false;

  constructor(
    private readonly socketPath: string,
    private readonly onEvent: (e: ServerEvent) => void,
    private readonly onState: (connected: boolean) => void,
  ) {
    this.connect();
  }

  private connect(): void {
    if (this.disposed) return;
    const s = net.connect(this.socketPath);
    this.sock = s;
    s.setEncoding('utf8');
    s.on('connect', () => {
      this.connected = true;
      this.onState(true);
    });
    s.on('data', (chunk: string) => {
      this.buf += chunk;
      let nl: number;
      while ((nl = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, nl);
        this.buf = this.buf.slice(nl + 1);
        if (!line.trim()) continue;
        let msg: (ServerEvent | Reply) & { id?: number };
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }
        if (typeof msg.id === 'number' && 'ok' in msg) {
          const w = this.waiting.get(msg.id);
          this.waiting.delete(msg.id);
          if (w) (msg as Reply).ok ? w.resolve((msg as Reply).result) : w.reject(new Error((msg as Reply).error ?? 'failed'));
        } else this.onEvent(msg as ServerEvent);
      }
    });
    const lost = () => {
      if (this.sock !== s) return;
      this.sock = undefined;
      this.buf = '';
      if (this.connected) this.onState(false);
      this.connected = false;
      for (const w of this.waiting.values()) w.reject(new Error('lost the connection to the training server'));
      this.waiting.clear();
      setTimeout(() => this.connect(), 2000);
    };
    s.on('error', lost);
    s.on('close', lost);
  }

  request<T = unknown>(type: string, args: Record<string, unknown> = {}): Promise<T> {
    if (!this.sock || !this.connected) return Promise.reject(new Error('not connected to the training server (it may be restarting)'));
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.sock!.write(JSON.stringify({ id, type, ...args }) + '\n');
    });
  }

  dispose(): void {
    this.disposed = true;
    this.sock?.destroy();
  }
}

/** The Output channels' language: syntaxes/frc190-output.tmLanguage.json colors Gradle, javac, JUnit and robot output. */
const OUTPUT_LANGUAGE = 'frc190-output';

export function activate(context: vscode.ExtensionContext): void {
  const socketPath = process.env.FRC190_CONTROL;
  const output = vscode.window.createOutputChannel('WPILib', OUTPUT_LANGUAGE);
  context.subscriptions.push(output);
  if (!socketPath) {
    output.appendLine('FRC190_CONTROL is not set: this VS Code is not running on the FRC 190 training server.');
    return;
  }

  const root = (): string => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '/workspace';
  const rel = (uri: vscode.Uri): string | undefined => {
    if (uri.scheme !== 'file') return undefined;
    const r = path.relative(root(), uri.fsPath);
    return r && !r.startsWith('..') && !path.isAbsolute(r) ? r.split(path.sep).join('/') : undefined;
  };

  let hello: Hello | undefined;
  let simRunning = false;
  let busy: 'build' | 'sim' | 'debug' | 'check' | undefined;
  let crashSeen = false;
  let debugAfterStart = false;
  let shownUpdate: string | undefined;
  let shownConflict: string | undefined;
  /** A plain Java course: Run opens the program in a terminal instead of simulating a robot. */
  const isJava = () => hello?.project.runtime === 'java';
  let programTerminal: vscode.Terminal | undefined;
  const programRunning = () => programTerminal !== undefined && programTerminal.exitStatus === undefined;
  /** The lesson list arrives with `hello`, maybe after a file is already open. */
  const lensesChanged = new vscode.EventEmitter<void>();
  context.subscriptions.push(lensesChanged);
  const javac = vscode.languages.createDiagnosticCollection('javac');
  context.subscriptions.push(javac);

  const setContext = (key: string, value: unknown) => void vscode.commands.executeCommand('setContext', key, value);

  // ---- keyboard shortcuts: read from this extension's package.json, so the list can't go stale --
  type Keybinding = { command: string; key: string; when?: string };
  const pkg = context.extension.packageJSON as { contributes: { keybindings: Keybinding[]; commands: { command: string; title: string }[] } };
  /** `ctrl+alt+shift+d` → `Ctrl+Alt+Shift+D`. The same keys on every OS (no mac override). */
  const keyLabel = (key: string) =>
    key
      .split(' ')
      .map((chord) => chord.split('+').map((k) => (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1))).join('+'))
      .join(' ');
  const keyOf = (command: string): string | undefined => {
    const k = pkg.contributes.keybindings.find((b) => b.command === command);
    return k && keyLabel(k.key);
  };

  // ---- status bar: like WPILib's, plus one button per tool -------------------------------------
  const simItem = vscode.window.createStatusBarItem('frc190.sim', vscode.StatusBarAlignment.Left, 50);
  simItem.name = 'Robot Simulation';
  // Where VS Code shows a remote connection: this project on the training server.
  const remoteItem = vscode.window.createStatusBarItem('frc190.remote', vscode.StatusBarAlignment.Left, 100000);
  remoteItem.name = 'FRC 190 Training Server';
  remoteItem.command = 'frc190.switchProject';
  remoteItem.backgroundColor = new vscode.ThemeColor('statusBarItem.remoteBackground');
  remoteItem.color = new vscode.ThemeColor('statusBarItem.remoteForeground');
  context.subscriptions.push(remoteItem);
  const toolItems: Record<ToolId, vscode.StatusBarItem> = {
    ds: vscode.window.createStatusBarItem('frc190.ds', vscode.StatusBarAlignment.Right, 105),
    ascope: vscode.window.createStatusBarItem('frc190.ascope', vscode.StatusBarAlignment.Right, 104),
    elastic: vscode.window.createStatusBarItem('frc190.elastic', vscode.StatusBarAlignment.Right, 103),
    pathplanner: vscode.window.createStatusBarItem('frc190.pathplanner', vscode.StatusBarAlignment.Right, 102),
    docs: vscode.window.createStatusBarItem('frc190.docs', vscode.StatusBarAlignment.Right, 101),
  };
  const toolInfo: Record<ToolId, { text: string; tooltip: string; command: string; name: string }> = {
    ds: { text: '$(game) Driver Station', tooltip: 'Enable the simulated robot, pick a mode, drive', command: 'frc190.openDriverStation', name: 'Driver Station' },
    ascope: { text: '$(graph-line) AdvantageScope', tooltip: 'Live plots, field and 3D views of the simulator', command: 'frc190.openAdvantageScope', name: 'AdvantageScope' },
    elastic: { text: '$(dashboard) Elastic', tooltip: 'The drive team dashboard: pick an auto, watch values live', command: 'frc190.openElastic', name: 'Elastic' },
    pathplanner: { text: '$(map) PathPlanner', tooltip: "Edit this robot's autonomous paths", command: 'frc190.openPathPlanner', name: 'PathPlanner' },
    docs: { text: '$(book) API Docs', tooltip: 'Search WPILib, vendor and GompeiLib javadoc', command: 'frc190.openApiDocs', name: 'API Docs' },
  };
  for (const [id, item] of Object.entries(toolItems) as [ToolId, vscode.StatusBarItem][]) {
    item.text = toolInfo[id].text;
    const key = keyOf(toolInfo[id].command);
    item.tooltip = key ? `${toolInfo[id].tooltip} (${key})` : toolInfo[id].tooltip;
    item.command = toolInfo[id].command;
    item.name = toolInfo[id].name;
    context.subscriptions.push(item);
  }
  context.subscriptions.push(simItem);
  const lessonItem = vscode.window.createStatusBarItem('frc190.lesson', vscode.StatusBarAlignment.Right, 106);
  lessonItem.name = 'Lesson';
  lessonItem.text = '$(mortar-board) Lesson';
  lessonItem.tooltip = 'Show the lesson beside your code';
  lessonItem.command = 'frc190.showLesson';
  context.subscriptions.push(lessonItem);
  const checkItem = vscode.window.createStatusBarItem('frc190.checkLesson', vscode.StatusBarAlignment.Right, 107);
  checkItem.name = 'Check my lesson';
  checkItem.text = '$(beaker) Check my lesson';
  checkItem.tooltip = "Run this lesson's tests: do they pass with your code?";
  checkItem.command = 'frc190.checkLesson';
  context.subscriptions.push(checkItem);
  const checkOutput = vscode.window.createOutputChannel('Check my lesson', OUTPUT_LANGUAGE);
  context.subscriptions.push(checkOutput);

  const render = () => {
    remoteItem.text = `$(remote) FRC 190${hello ? `: ${hello.project.title}` : ''}`;
    remoteItem.tooltip = [
      hello ? `${hello.project.repo}${hello.project.kind === 'team' ? ` (branch ${hello.project.branch})` : ''}` : 'Connecting…',
      ...(hello?.versions ?? []),
      'Click to open another project',
    ].join('\n');
    remoteItem.show();
    if (!control.connected) {
      simItem.text = '$(debug-disconnect) Training server';
      simItem.tooltip = 'Reconnecting to the training server…';
      simItem.command = undefined;
    } else if (busy === 'check') {
      simItem.text = '$(sync~spin) Checking lesson…';
      simItem.tooltip = "Running this lesson's tests";
      simItem.command = 'workbench.action.output.toggleOutput';
    } else if (busy === 'build') {
      simItem.text = '$(sync~spin) Building…';
      simItem.tooltip = 'Building robot code';
      simItem.command = 'workbench.action.output.toggleOutput';
    } else if (busy) {
      simItem.text = '$(sync~spin) Starting simulation…';
      simItem.tooltip = 'Building, then starting the simulator';
      simItem.command = 'workbench.action.output.toggleOutput';
    } else if (isJava()) {
      simItem.text = programRunning() ? '$(debug-restart) Run Again' : '$(play) Run';
      simItem.tooltip = programRunning() ? 'Stop your program and run it again (F5); Shift+F5 stops it' : 'Build your program and run it in the terminal (F5)';
      simItem.command = 'frc190.run';
    } else if (simRunning) {
      simItem.text = '$(debug-stop) Stop Simulation';
      simItem.tooltip = 'The robot simulation is running (Shift+F5 stops it)';
      simItem.command = 'frc190.stopSim';
    } else {
      simItem.text = '$(debug-start) Simulate Robot Code';
      simItem.tooltip = 'Build and simulate the robot code (F5)';
      simItem.command = 'frc190.simulate';
    }
    simItem.show();
    for (const [id, item] of Object.entries(toolItems) as [ToolId, vscode.StatusBarItem][]) {
      // A plain Java program has no robot: no Driver Station, AdvantageScope or Elastic.
      if (control.connected && (id !== 'pathplanner' || hello?.hasPaths) && (id === 'docs' || !isJava())) item.show();
      else item.hide();
    }
    if (control.connected) lessonItem.show();
    else lessonItem.hide();
    if (control.connected && hello?.project.kind === 'course') checkItem.show();
    else checkItem.hide();
    setContext('frc190.simRunning', isJava() ? programRunning() : simRunning);
    setContext('frc190.isJava', isJava());
  };

  // ---- events from the server -------------------------------------------------------------------
  const onEvent = (e: ServerEvent) => {
    switch (e.type) {
      case 'hello':
        hello = e;
        lensesChanged.fire();
        simRunning = e.simRunning;
        setContext('frc190.isCourse', e.project.kind === 'course');
        setContext('frc190.hasPaths', e.hasPaths);
        showToolchainUpdate(e.toolchainUpdate);
        showConflict(e.conflictBranch);
        break;
      case 'sandbox':
        // Save now, so nothing typed since the last autosave is lost when the sandbox restarts.
        if (e.event === 'restarting') void vscode.workspace.saveAll(false);
        break;
      case 'output':
        output.append(e.text);
        if (ROBOT_CRASH.test(e.text)) crashSeen = true;
        if (debugAfterStart) {
          const m = JDWP_READY.exec(e.text);
          if (m) {
            debugAfterStart = false;
            void attachDebugger(Number(m[1]));
          }
        }
        break;
      case 'status':
        if (e.state === 'sim-starting') crashSeen = false;
        if (e.state === 'sim-running' && debugAfterStart) {
          // JDWP prints its ready line before the robot program starts; no line by now means this
          // project's sim task can't take a debugger (WPILib 2025/2026's simulateJava).
          setTimeout(() => {
            if (!debugAfterStart || !simRunning) return;
            debugAfterStart = false;
            void vscode.window.showWarningMessage("This project's simulation can't be debugged here (it uses WPILib 2025/2026's simulateJava). It's running without the debugger.");
          }, 20_000);
        }
        if (e.state === 'sim-running' || e.state === 'sim-starting') simRunning = true;
        if (e.state === 'sim-stopped') {
          simRunning = false;
          debugAfterStart = false;
          if (crashSeen) {
            void vscode.window
              .showErrorMessage('The robot program crashed, so the simulator stopped. The first "Unhandled exception" in the output names the line that failed.', 'Show Output')
              .then((a) => a && output.show(true));
          }
        }
        break;
      case 'diagnostics':
        showJavacErrors(e.diagnostics);
        break;
      case 'openFile':
        void openFile(e.path, e.line, e.find);
        break;
      case 'toolchainUpdate':
        showToolchainUpdate(e.update);
        break;
      case 'conflict':
        showConflict(e.branch);
        break;
      case 'tour':
        void tourAction(e.action, e.file);
        break;
      case 'git':
        if (e.event === 'pulled') vscode.window.setStatusBarMessage('$(cloud-download) Pulled new commits from GitHub', 5000);
        if (e.event === 'committed') vscode.window.setStatusBarMessage('$(git-commit) Saved to GitHub', 4000);
        break;
    }
    render();
  };

  const control = new Control(socketPath, onEvent, () => render());
  context.subscriptions.push({ dispose: () => control.dispose() });
  render();
  // What the student does here, for the mentors' page (activity.ts).
  const activity = trackActivity(context, (events) => control.request('activity', { events }), rel);

  async function openFile(file: string, line?: number, find?: string) {
    const uri = vscode.Uri.file(path.join(root(), file));
    try {
      const doc = await vscode.workspace.openTextDocument(uri);
      // `find`: a lesson's TODO marker. Once the student has replaced it, keep their place in the file.
      const at = find ? doc.getText().indexOf(find) : -1;
      const target = at >= 0 ? doc.positionAt(at).with({ character: 0 }) : line ? new vscode.Position(line - 1, 0) : undefined;
      const ed = await vscode.window.showTextDocument(doc, {
        selection: target && new vscode.Range(target, target),
        preview: false,
      });
      if (target) ed.revealRange(new vscode.Range(target, target), vscode.TextEditorRevealType.InCenter);
    } catch {
      // The file isn't in this lesson's snapshot (yet): nothing to show.
    }
  }

  /**
   * Build errors from javac, for files the Java extension doesn't already flag on the same line
   * (it usually does; javac still catches what the language server can't see, like a broken
   * Gradle import).
   */
  function showJavacErrors(diagnostics: Diagnostic[]) {
    const byFile = new Map<string, vscode.Diagnostic[]>();
    for (const d of diagnostics) {
      const uri = vscode.Uri.file(path.join(root(), d.file));
      const line = Math.max(0, d.line - 1);
      const live = vscode.languages.getDiagnostics(uri).filter((x) => x.source !== 'javac');
      if (live.some((x) => x.range.start.line === line && x.severity === vscode.DiagnosticSeverity.Error)) continue;
      const diag = new vscode.Diagnostic(
        new vscode.Range(line, Math.max(0, d.column - 1), line, Number.MAX_SAFE_INTEGER),
        d.message,
        d.severity === 'error' ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning,
      );
      diag.source = 'javac';
      const key = uri.toString();
      byFile.set(key, [...(byFile.get(key) ?? []), diag]);
    }
    javac.clear();
    for (const [key, list] of byFile) javac.set(vscode.Uri.parse(key), list);
  }

  function showToolchainUpdate(update?: Update) {
    setContext('frc190.toolchainUpdate', Boolean(update));
    if (!update || shownUpdate === update.url) return;
    shownUpdate = update.url;
    const what = update.title.replace(/^Update toolchain:?\s*/, '');
    const message =
      update.kind === 'courses'
        ? 'The lessons changed: an update for your courses is ready. Your own code is kept; the rest is merged in.'
        : update.kind === 'lessons'
          ? 'Updated lesson files are ready for your project. Only files you have not changed are replaced.'
          : `A toolchain update is ready for your project (${what}). It changes only build files.`;
    void vscode.window
      .showInformationMessage(message, 'Apply', 'What changes?')
      .then((a) => {
        if (a === 'Apply') void vscode.commands.executeCommand('frc190.applyToolchainUpdate');
        if (a === 'What changes?') void vscode.env.openExternal(vscode.Uri.parse(update.url));
      });
  }

  function showConflict(branch?: string) {
    if (!branch || shownConflict === branch || !hello) return;
    shownConflict = branch;
    const url = `https://github.com/${hello.project.repo}/tree/${branch}`;
    void vscode.window
      .showWarningMessage(
        `Your edits conflicted with commits pushed from another computer. Nothing was lost: they're on branch ${branch}. The editor shows the pushed version. Ask a mentor if you need help merging.`,
        'Open on GitHub',
        'Dismiss',
      )
      .then((a) => {
        if (a === 'Open on GitHub') void vscode.env.openExternal(vscode.Uri.parse(url));
        if (a === 'Dismiss') void control.request('dismissConflict').catch(() => undefined);
      });
  }

  async function attachDebugger(port: number) {
    const folder = vscode.workspace.workspaceFolders?.[0];
    const ok = await vscode.debug.startDebugging(folder, {
      type: 'java',
      request: 'attach',
      name: 'Robot Code (simulation)',
      hostName: '127.0.0.1',
      port,
    });
    if (!ok) void vscode.window.showErrorMessage("Couldn't attach the debugger to the simulator. Is the Java extension still loading? Try Debug again in a moment.");
  }

  // ---- plain Java: Run ----------------------------------------------------------------------------
  /**
   * Builds on the server (so errors show like a robot build), then runs the main class in a terminal
   * of its own, where the student types the program's input. Running again replaces the last run.
   */
  async function runProgram() {
    if (busy || !hello) return;
    busy = 'build';
    render();
    output.clear();
    output.appendLine('> Run');
    try {
      await vscode.workspace.saveAll(false);
      const r = await control.request<{ ok: boolean; diagnostics: Diagnostic[] }>('build');
      if (!r.ok) {
        const n = r.diagnostics.filter((d) => d.severity === 'error').length;
        output.appendLine(`BUILD FAILED: ${n} error(s).`);
        tourEvent('build-failed');
        const a = await vscode.window.showErrorMessage(`Your program has ${n || 'some'} error${n === 1 ? '' : 's'}, so it can't run yet. Red squiggles show where.`, 'Show Problems', 'Show Output');
        if (a === 'Show Problems') void vscode.commands.executeCommand('workbench.actions.view.problems');
        if (a === 'Show Output') output.show(false);
        const first = r.diagnostics.find((d) => d.severity === 'error');
        if (first) await openFile(first.file, first.line);
        return;
      }
      stopProgram();
      programTerminal = vscode.window.createTerminal({ name: `Run: ${hello.project.title}`, cwd: root(), iconPath: new vscode.ThemeIcon('play') });
      programTerminal.show(false);
      programTerminal.sendText(`clear; java -cp build/classes/java/main ${hello.project.mainClass ?? 'Main'}`);
      tourEvent('ran');
    } catch (e) {
      fail('Could not run your program')(e as Error);
    } finally {
      busy = undefined;
      render();
    }
  }

  function stopProgram() {
    programTerminal?.dispose();
    programTerminal = undefined;
    render();
  }
  context.subscriptions.push(
    vscode.window.onDidCloseTerminal((t) => {
      if (t === programTerminal) {
        programTerminal = undefined;
        render();
      }
    }),
  );

  // ---- the IDE tour --------------------------------------------------------------------------------
  /** On while the page's IDE tour runs: then what the student does here goes back to it. */
  let touring = false;
  const tourEvent = (event: string) => {
    if (touring) void control.request('tourEvent', { event }).catch(() => undefined);
  };

  /** Shows the part of VS Code a tour step is about. */
  async function tourAction(action: string, file?: string) {
    const run = (id: string, ...args: unknown[]) => vscode.commands.executeCommand(id, ...args).then(undefined, () => undefined);
    // Any step means a tour is on (VS Code may have connected after it started).
    touring = action !== 'end';
    switch (action) {
      case 'start':
      case 'end':
        break;
      case 'explorer':
        await run('workbench.view.explorer');
        break;
      case 'search':
        await run('workbench.view.search');
        break;
      case 'scm':
        await run('workbench.view.scm');
        break;
      case 'open':
        if (file) await openFile(file);
        break;
      case 'focusEditor':
        await run('workbench.action.focusActiveEditorGroup');
        break;
      case 'problems':
        await run('workbench.actions.view.problems');
        break;
      case 'output':
        output.show(true);
        break;
      case 'terminal':
        await run('workbench.action.terminal.focus');
        break;
      case 'closePanel':
        await run('workbench.action.closePanel');
        break;
      case 'palette':
        await run('workbench.action.showCommands');
        break;
      case 'closePalette':
        await run('workbench.action.closeQuickOpen');
        break;
      case 'shortcuts':
        await run('frc190.showShortcuts');
        break;
    }
  }

  // What the tour waits for: a file opened, typing, a red squiggle and its fix, a save, a terminal.
  let tourHadError = false;
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((ed) => {
      const file = ed && rel(ed.document.uri);
      if (file) tourEvent(`editor:${file}`);
    }),
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.contentChanges.length && rel(e.document.uri)) tourEvent('typed');
    }),
    vscode.workspace.onDidSaveTextDocument((d) => rel(d.uri) && tourEvent('saved')),
    vscode.languages.onDidChangeDiagnostics((e) => {
      const ed = vscode.window.activeTextEditor;
      if (!touring || !ed || !e.uris.some((u) => u.toString() === ed.document.uri.toString())) return;
      const errors = vscode.languages.getDiagnostics(ed.document.uri).filter((d) => d.severity === vscode.DiagnosticSeverity.Error).length;
      if (errors && !tourHadError) tourEvent('error');
      if (!errors && tourHadError) tourEvent('clean');
      tourHadError = errors > 0;
    }),
    vscode.window.onDidOpenTerminal(() => tourEvent('terminal')),
  );

  // ---- commands ---------------------------------------------------------------------------------
  const fail = (what: string) => (e: Error) => void vscode.window.showErrorMessage(`${what}: ${e.message}`);
  const cmd = (id: string, fn: (...args: unknown[]) => unknown) =>
    context.subscriptions.push(
      vscode.commands.registerCommand(id, (...args: unknown[]) => {
        activity.command(id, args);
        return fn(...args);
      }),
    );

  const run = async (what: 'build' | 'sim' | 'debug') => {
    if (busy) return;
    busy = what;
    render();
    output.clear();
    output.show(true);
    output.appendLine(what === 'build' ? '> Build Robot Code' : what === 'debug' ? '> Debug Robot Code (simulation)' : '> Simulate Robot Code');
    try {
      await vscode.workspace.saveAll(false);
      debugAfterStart = what === 'debug';
      const r = await control.request<{ ok: boolean; diagnostics: Diagnostic[] }>(what === 'build' ? 'build' : 'simulate', { debug: what === 'debug' });
      if (!r.ok) {
        debugAfterStart = false;
        const n = r.diagnostics.filter((d) => d.severity === 'error').length;
        output.appendLine(`BUILD FAILED: ${n} error(s).`);
        const a = await vscode.window.showErrorMessage(`Build failed with ${n} error${n === 1 ? '' : 's'}. Red squiggles show where.`, 'Show Problems', 'Show Output');
        if (a === 'Show Problems') void vscode.commands.executeCommand('workbench.actions.view.problems');
        if (a === 'Show Output') output.show(false);
        const first = r.diagnostics.find((d) => d.severity === 'error');
        if (first) await openFile(first.file, first.line);
      } else if (what === 'build') output.appendLine('BUILD SUCCESSFUL');
      else output.appendLine(what === 'debug' ? 'Simulator starting; the debugger attaches when it is ready.' : 'Simulator starting. Use the Driver Station to enable the robot.');
    } catch (e) {
      debugAfterStart = false;
      fail(what === 'build' ? 'Build failed' : 'Could not start the simulation')(e as Error);
    } finally {
      busy = undefined;
      render();
    }
  };

  // ---- Check my lesson ---------------------------------------------------------------------------
  type LessonCheck = { ran: boolean; ok: boolean; tests: { name: string; ok: boolean; message?: string }[]; diagnostics: Diagnostic[] };
  const lessonOf = (id: string) => hello?.lessons.find((l) => l.id === id || l.blocks?.includes(id));

  /** The lesson to check: given, else a TODO at or above the cursor, else the first lesson with a TODO left. */
  const currentLesson = async (given?: unknown): Promise<string | undefined> => {
    if (typeof given === 'string' && lessonOf(given)) return lessonOf(given)!.id;
    const ed = vscode.window.activeTextEditor;
    if (ed) {
      for (let i = ed.selection.active.line; i >= Math.max(0, ed.selection.active.line - 60); i--) {
        const id = /\/\/\s*TODO\(([^)\s]+)\)/.exec(ed.document.lineAt(i).text)?.[1];
        if (id && lessonOf(id)) return lessonOf(id)!.id;
      }
    }
    const left = new Set<string>();
    for (const uri of await vscode.workspace.findFiles('src/**/*.java', undefined, 2000)) {
      const text = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
      for (const m of text.matchAll(/\/\/\s*TODO\(([^)\s]+)\)/g)) if (lessonOf(m[1])) left.add(lessonOf(m[1])!.id);
    }
    const first = hello?.lessons.find((l) => left.has(l.id));
    const pick = await vscode.window.showQuickPick(
      (hello?.lessons ?? []).map((l) => ({ label: l.title, description: l.id, id: l.id, picked: l.id === first?.id })).sort((a, b) => Number(b.picked) - Number(a.picked)),
      { placeHolder: first ? `Check which lesson? (yours has TODOs left from "${first.title}" on)` : 'Check which lesson?' },
    );
    return pick?.id;
  };

  cmd('frc190.checkLesson', async (given) => {
    if (busy || hello?.project.kind !== 'course') return;
    const lesson = await currentLesson(given);
    if (!lesson) return;
    const title = lessonOf(lesson)?.title ?? lesson;
    busy = 'check';
    render();
    output.clear();
    checkOutput.clear();
    checkOutput.appendLine(`> Check my lesson: ${title}`);
    try {
      await vscode.workspace.saveAll(false);
      const r = await control.request<LessonCheck>('checkLesson', { lesson });
      if (!r.ran) {
        const n = r.diagnostics.filter((d) => d.severity === 'error').length;
        checkOutput.appendLine(n ? `Your code didn't compile (${n} error${n === 1 ? '' : 's'}), so nothing could be checked.` : "The tests didn't run. The WPILib output has Gradle's messages.");
        const a = await vscode.window.showErrorMessage(n ? `Fix the ${n} compile error${n === 1 ? '' : 's'} first: red squiggles show where.` : "The lesson's tests didn't run.", 'Show Problems', 'Show Output');
        if (a === 'Show Problems') void vscode.commands.executeCommand('workbench.actions.view.problems');
        if (a === 'Show Output') output.show(false);
        return;
      }
      if (!r.tests.length) {
        checkOutput.appendLine('This lesson has no checks yet. Use its Check section instead.');
        void vscode.window.showInformationMessage(`"${title}" has no checks yet. Use the lesson's Check section instead.`);
        return;
      }
      for (const t of r.tests) {
        checkOutput.appendLine(`${t.ok ? '  ✓' : '  ✗'} ${t.name}`);
        if (!t.ok && t.message) checkOutput.appendLine(`      ${t.message}`);
      }
      const failed = r.tests.filter((t) => !t.ok).length;
      tourEvent('checked');
      if (r.ok) {
        checkOutput.appendLine(`\nAll ${r.tests.length} checks pass. Saved to your progress.`);
        void vscode.window.showInformationMessage(`✓ ${title}: all ${r.tests.length} checks pass.`);
      } else {
        checkOutput.appendLine(`\n${failed} of ${r.tests.length} checks don't pass yet.`);
        checkOutput.show(true);
        void vscode.window.showWarningMessage(`${title}: ${failed} of ${r.tests.length} checks don't pass yet. The "Check my lesson" output says which, and why.`);
      }
    } catch (e) {
      fail('Could not check the lesson')(e as Error);
    } finally {
      busy = undefined;
      render();
    }
  });

  const openTool = (tool: ToolId) => control.request('openTool', { tool }).catch(fail('Could not open the tool'));

  cmd('frc190.wpilibMenu', () => vscode.commands.executeCommand('workbench.action.quickOpen', '>WPILib: '));
  cmd('frc190.simulate', () => (isJava() ? runProgram() : run('sim')));
  cmd('frc190.run', () => (isJava() ? runProgram() : run('sim')));
  cmd('frc190.debug', () => run('debug'));
  cmd('frc190.build', () => run('build'));
  cmd('frc190.stopSim', async () => {
    if (isJava()) return stopProgram();
    debugAfterStart = false;
    if (vscode.debug.activeDebugSession?.name === 'Robot Code (simulation)') await vscode.debug.stopDebugging(vscode.debug.activeDebugSession);
    await control.request('stopSim').catch(fail('Could not stop the simulation'));
    simRunning = false;
    render();
  });
  cmd('frc190.openDriverStation', () => openTool('ds'));
  cmd('frc190.openAdvantageScope', () => openTool('ascope'));
  cmd('frc190.openElastic', () => openTool('elastic'));
  cmd('frc190.openPathPlanner', () => openTool('pathplanner'));
  cmd('frc190.openApiDocs', () => openTool('docs'));
  cmd('frc190.showLesson', (lesson) =>
    control.request('lesson', { lesson: typeof lesson === 'string' ? lesson : undefined }).catch(fail('Could not show the lesson')),
  );

  // "Open lesson" above each TODO(<lesson id>) the student hasn't written yet.
  context.subscriptions.push(
    vscode.languages.registerCodeLensProvider(
      { language: 'java', scheme: 'file' },
      {
        provideCodeLenses(doc) {
          const lessons = new Map((hello?.lessons ?? []).flatMap((l) => [l.id, ...(l.blocks ?? [])].map((id) => [id, l] as const)));
          const lenses: vscode.CodeLens[] = [];
          for (let i = 0; i < doc.lineCount; i++) {
            const line = doc.lineAt(i);
            const id = /\/\/\s*TODO\(([^)\s]+)\)/.exec(line.text)?.[1];
            const lesson = id && lessons.get(id);
            if (lesson) {
              lenses.push(new vscode.CodeLens(line.range, { title: `$(mortar-board) Open lesson: ${lesson.title}`, command: 'frc190.showLesson', arguments: [lesson.id] }));
              lenses.push(new vscode.CodeLens(line.range, { title: '$(beaker) Check my lesson', command: 'frc190.checkLesson', arguments: [lesson.id] }));
            }
          }
          return lenses;
        },
        onDidChangeCodeLenses: lensesChanged.event,
      },
    ),
  );

  /** Every shortcut this IDE adds, and the browser Driver Station's keys. Picking one runs it. */
  cmd('frc190.showShortcuts', async () => {
    type Item = vscode.QuickPickItem & { command?: string };
    const title = (command: string) => pkg.contributes.commands.find((c) => c.command === command)?.title ?? command;
    const seen = new Set<string>();
    const items: Item[] = [{ label: 'This IDE', kind: vscode.QuickPickItemKind.Separator }];
    for (const b of pkg.contributes.keybindings) {
      if (b.command === 'frc190.openPathPlanner' && !hello?.hasPaths) continue;
      if (seen.has(b.key)) continue; // API docs: one key, two commands (open / look up)
      seen.add(b.key);
      const docs = b.command === 'frc190.lookUpDocs' || b.command === 'frc190.openApiDocs';
      items.push({
        label: docs ? 'Open API Docs' : title(b.command),
        description: keyLabel(b.key),
        detail: docs ? 'In a Java file, looks up the word under the cursor' : undefined,
        command: docs ? 'frc190.openApiDocs' : b.command,
      });
    }
    items.push(
      { label: 'Driver Station (the bar under the editor)', kind: vscode.QuickPickItemKind.Separator },
      { label: 'Disable the robot', description: 'Space', detail: 'Anywhere outside the editor and the tools, like the real Driver Station' },
      { label: 'Drive with the keyboard', description: 'W A S D, Q E to turn', detail: 'While the Drive button is selected' },
      { label: 'VS Code', kind: vscode.QuickPickItemKind.Separator },
      { label: 'All VS Code keyboard shortcuts…', description: 'Ctrl+K Ctrl+S', command: 'workbench.action.openGlobalKeybindings' },
    );
    const pick = await vscode.window.showQuickPick(items, { placeHolder: 'Keyboard shortcuts (pick one to run it)', matchOnDescription: true, matchOnDetail: true });
    if (pick?.command) await vscode.commands.executeCommand(pick.command);
  });

  cmd('frc190.startTool', async () => {
    const items = (Object.keys(toolInfo) as ToolId[])
      .filter((id) => id !== 'pathplanner' || hello?.hasPaths)
      .map((id) => ({ label: toolInfo[id].text.replace(/^\$\((\S+)\)/, '$($1)'), detail: toolInfo[id].tooltip, id }));
    const pick = await vscode.window.showQuickPick(items, { placeHolder: 'Select a tool to start' });
    if (pick) await openTool(pick.id);
  });

  /** The word under the cursor, with a `Class.` qualifier in front of it if there is one. */
  cmd('frc190.lookUpDocs', async () => {
    const ed = vscode.window.activeTextEditor;
    let query = '';
    if (ed) {
      const range = ed.document.getWordRangeAtPosition(ed.selection.active);
      if (range) {
        const word = ed.document.getText(range);
        const before = ed.document.lineAt(range.start.line).text.slice(0, range.start.character);
        const qualifier = /([A-Z]\w*)\.$/.exec(before)?.[1];
        query = qualifier ? `${qualifier}.${word}` : word;
      }
    }
    await control.request('docs', { query }).catch(fail('Could not open the API docs'));
  });

  cmd('frc190.checkpoint', async () => {
    const message = await vscode.window.showInputBox({ prompt: 'Describe what you changed (Enter commits and pushes to GitHub)', placeHolder: 'Message' });
    if (message === undefined) return;
    await vscode.workspace.saveAll(false);
    try {
      const r = await control.request<{ committed: boolean; status: string; branch?: string }>('checkpoint', { message });
      if (r.status === 'conflict') void vscode.window.showWarningMessage(`Saved, but your edits conflicted with a push; they're on branch ${r.branch}.`);
      else void vscode.window.showInformationMessage(r.committed ? `Committed: "${message || 'Autosave'}"` : 'Nothing new to commit.');
    } catch (e) {
      fail('Could not save a checkpoint')(e as Error);
    }
  });

  cmd('frc190.resetFile', async () => {
    const ed = vscode.window.activeTextEditor;
    const file = ed && rel(ed.document.uri);
    if (!file || !hello) return void vscode.window.showInformationMessage('Open a file from your project first.');
    const pick = await vscode.window.showQuickPick(
      hello.lessons.map((l) => ({ label: l.title, description: l.id, id: l.id })),
      { placeHolder: `Reset ${path.basename(file)} to the start of which lesson?` },
    );
    if (!pick) return;
    const sure = await vscode.window.showWarningMessage(
      `Replace ${file} with its version from the start of "${pick.label}"? Your current version stays in your git history.`,
      { modal: true },
      'Reset',
    );
    if (sure !== 'Reset') return;
    await ed!.document.save();
    try {
      await control.request('resetFile', { path: file, lesson: pick.id });
      void vscode.window.showInformationMessage(`Reset ${path.basename(file)} to the start of ${pick.label}.`);
    } catch (e) {
      fail(`Could not reset ${path.basename(file)}`)(e as Error);
    }
  });

  cmd('frc190.applyToolchainUpdate', async () => {
    await vscode.workspace.saveAll(false);
    try {
      await control.request('applyToolchainUpdate');
      shownUpdate = undefined;
      setContext('frc190.toolchainUpdate', false);
      void vscode.window.showInformationMessage('Update applied. Build to check that everything still compiles.', 'Build').then((a) => a && run('build'));
    } catch (e) {
      fail('Could not apply the update (ask a mentor)')(e as Error);
    }
  });

  cmd('frc190.switchProject', async () => {
    await vscode.workspace.saveAll(false);
    await control.request('navigate', { to: 'welcome' }).catch(fail('Could not switch projects'));
  });
  cmd('frc190.back', async () => {
    await vscode.workspace.saveAll(false);
    await control.request('navigate', { to: 'back' }).catch(fail('Could not leave the IDE'));
  });

  // Opening a PathPlanner path or auto opens PathPlanner beside it (unless the student closed it before).
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((ed) => {
      const file = ed && rel(ed.document.uri);
      if (file && /^src\/main\/deploy\/pathplanner\/.+\.(path|auto)$/.test(file)) {
        void control.request('openTool', { tool: 'pathplanner', auto: true }).catch(() => undefined);
      }
    }),
  );
  // A debug session ending on its own (the student pressed Stop in the debug toolbar) stops the sim too.
  context.subscriptions.push(
    vscode.debug.onDidTerminateDebugSession((s) => {
      if (s.name === 'Robot Code (simulation)' && simRunning) void control.request('stopSim').catch(() => undefined);
    }),
  );
}

export function deactivate(): void {
  // Control.dispose runs through context.subscriptions.
}
