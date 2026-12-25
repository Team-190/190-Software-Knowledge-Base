import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import type { WebSocket } from 'ws';
import type { Config } from './config.js';
import { ControlServer, type ControlHandler } from './control.js';
import { parseJavacOutput, type Diagnostic } from './diagnostics.js';
import { readLessonResults, type LessonCheck } from './lesson-tests.js';
import type { PathPolicy } from './paths.js';
import { DEFAULT_USER_SETTINGS, machineSettings, type JdkRuntime } from './vscode-settings.js';

/** Where the workspace is mounted inside runner containers. */
export const CONTAINER_WORKSPACE = '/workspace';
/** halsim_ws_server's default port and path. */
export const HALSIM_PORT = 3300;
export const HALSIM_PATH = '/wpilibws';
/** NT4 server port in a simulated robot program. */
export const NT4_PORT = 5810;
/** This repo's training/ directory (dev runner only). */
/** training-templates (the site's training/templates submodule): local dev builds against its .generated/maven and init scripts. */
const TRAINING_ROOT = path.resolve(import.meta.dirname, '../../../training/templates');
/** The runner image's own Gradle init scripts (ide, platform-sim, offline...), for local dev. */
const RUNNER_GRADLE_DIR = path.resolve(import.meta.dirname, '../../runner-image/gradle');
/** JDK 17 in the runner image, for team repos still on WPILib 2025/2026 (Gradle 8 can't run on 25). */
export const CONTAINER_JDK17 = '/opt/jdk17';
/** The image's default JDK (the toolchain's, from eclipse-temurin). */
export const CONTAINER_JDK_DEFAULT = '/opt/java/openjdk';
/** code-server in the runner image, and its preinstalled (read-only) extensions. */
const CONTAINER_CODE_SERVER = '/opt/code-server/bin/code-server';
const CONTAINER_EXTENSIONS = '/opt/code-server/extensions';
/** code-server's user-data dir in the container (settings, UI state, the Java extension's caches). */
export const CONTAINER_VSCODE_DATA = '/home/runner/.local/share/code-server';
/** The session's run dir (code-server's socket, the control socket) in the container. */
export const CONTAINER_RUN = '/run/frc190';
/** How long a new sandbox gets for code-server to start listening. */
const CODE_SERVER_START_MS = 60_000;
/** Warning an open IDE gets before its sandbox moves to a newer image (like a server update's). */
export const SANDBOX_UPDATE_NOTICE_S = 15;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A line for the student's log (student-log.ts), with any detail lines under it. */
export type StudentLogFn = (text: string, details?: string[]) => void;
/** A structured event for the mentors' activity view (activity.ts): its type and data. */
export type StudentEventFn = (type: string, data?: Record<string, unknown>) => void;
/** How much of Gradle's or the sim's output goes with a build, check or crash event. */
const EVENT_OUTPUT_LINES = 120;
const lastLines = (out: string, n = EVENT_OUTPUT_LINES) => out.split('\n').filter((l) => l.trim()).slice(-n);
/** How many build errors, and lines of a crashed sim's output, go in the student's log. */
const LOG_DETAIL_LINES = 8;

const seconds = (since: number) => `${Math.max(1, Math.round((Date.now() - since) / 1000))} s`;

/** A build's errors for the student's log: "path:line: message", the first few. */
function diagnosticLines(diagnostics: Diagnostic[]): string[] {
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const lines = errors.slice(0, LOG_DETAIL_LINES).map((d) => `${d.file}:${d.line}: ${d.message}`);
  if (errors.length > LOG_DETAIL_LINES) lines.push(`... and ${errors.length - LOG_DETAIL_LINES} more`);
  return lines;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Gradle's "* What went wrong:" section, for a failed build with no javac errors. */
export function gradleFailure(out: string): string[] {
  const lines = out.split('\n');
  const start = lines.findIndex((l) => l.startsWith('* What went wrong:'));
  if (start < 0) return lines.filter((l) => l.trim()).slice(-LOG_DETAIL_LINES);
  const section: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (/^\* (Try|Where|Exception is):/.test(l) || section.length >= LOG_DETAIL_LINES) break;
    if (l.trim()) section.push(l.trim());
  }
  return section;
}

/**
 * The end of a sim that ended by itself: from the last exception's first line (a robot program
 * crash prints one), else the last lines. Gradle's own failure message after it is left out.
 */
export function crashLines(tail: string[]): string[] {
  const header = /(Exception in thread|Unhandled exception|^Error at |^ERROR|\b[\w.$]*(Exception|Error)(:|$))/;
  let at = -1;
  for (let i = tail.length - 1; i >= 0; i--) {
    if (header.test(tail[i]) && !/^\s+at /.test(tail[i]) && !/^(FAILURE|BUILD FAILED|> Task)/.test(tail[i])) {
      at = i;
      // The first line of that exception (a "Caused by" chain or a Robot error header above it).
      while (at > 0 && header.test(tail[at - 1]) && !/^\s+at /.test(tail[at - 1])) at--;
      break;
    }
  }
  if (at < 0) return tail.slice(-LOG_DETAIL_LINES);
  const out = tail.slice(at, at + LOG_DETAIL_LINES);
  const gradle = out.findIndex((l, i) => i > 0 && /^(> Task|FAILURE|BUILD FAILED)/.test(l));
  return gradle > 0 ? out.slice(0, gradle) : out;
}

/** What differs between projects when building and simulating. */
export type ProjectRuntime = {
  /** Robot program main class: stopping the sim kills the JVM running it. */
  mainClass: string;
  /** GradleRIO's simulate task: `run` from 2027 on, `simulateJava` before. */
  simTask: string;
  /** JDK major version for Gradle, if not the image's default (only 17 is installed besides it). */
  java?: number;
  /** What the student may edit (paths.ts): read-only rules in VS Code. Default `course`. */
  policy?: PathPolicy;
};

export const DEFAULT_RUNTIME: ProjectRuntime = { mainClass: 'first.Main', simTask: 'run' };

export type RunnerEvent =
  | { type: 'output'; stream: 'stdout' | 'stderr'; text: string }
  | { type: 'status'; state: 'building' | 'built' | 'build-failed' | 'sim-starting' | 'sim-running' | 'sim-stopped' }
  | { type: 'diagnostics'; diagnostics: Diagnostic[] }
  /** The sandbox moves to a newer runner image: VS Code restarts, files stay (they're on the host). */
  | { type: 'sandbox'; event: 'restarting'; seconds: number }
  | { type: 'sandbox'; event: 'restarted' };

/** Limits how many Gradle builds run at once across all students (MAX_CONCURRENT_BUILDS; size it to the server's cores and RAM). */
class Semaphore {
  private waiting: (() => void)[] = [];
  constructor(private available: number) {}
  async acquire(): Promise<() => void> {
    if (this.available > 0) this.available--;
    else await new Promise<void>((resolve) => this.waiting.push(resolve));
    return () => {
      const next = this.waiting.shift();
      if (next) next();
      else this.available++;
    };
  }
  get queued(): number {
    return this.waiting.length;
  }
}

function run(cmd: string, args: string[]): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    const p = spawn(cmd, args);
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code: code ?? 1, out }));
    p.on('error', (err) => resolve({ code: 1, out: String(err) }));
  });
}

/**
 * One sandboxed container per active student+course. Its main process is the student's VS Code
 * (code-server, on a unix socket this server proxies to the browser); builds and sims run in it with
 * `docker exec`. It stays up while the student has the IDE open so the Gradle daemon and the Java
 * language server stay warm, and is removed after SIM_IDLE_MINUTES with nothing connected.
 *
 * After an update pulls a newer runner image, a sandbox nobody is connected to is removed (the next
 * open starts one on the new image), and one in use is moved to it after a warning (refresh()).
 *
 * Sandbox: no internet (internal Docker network shared only with this server), memory/CPU/PID
 * limits, all capabilities dropped, non-root user. Mounted: the student's own workspace, the
 * project's VS Code data, and a run dir holding code-server's socket and the control socket
 * (control.ts). code-server has no password: only its own socket reaches it, so other sandboxes on
 * the network can't.
 */
export class Session extends EventEmitter {
  private sim?: ChildProcess;
  private lastActive = Date.now();
  simRunning = false;
  /** Local dev (RUNNER_MODE=local): code-server runs on this machine. */
  private localEditor?: ChildProcess;
  readonly control: ControlServer;
  /** Set by the server: answers the extension's requests (build, simulate, open a tool, ...). */
  onControl?: ControlHandler;
  /** Set by the server: the `hello` the extension gets when it connects. */
  helloInfo?: () => Promise<object>;
  /** Open connections: the IDE page's console and VS Code's websockets (attach()). */
  private readonly sockets = new Set<WebSocket>();
  /** Builds and lesson checks running or queued: the sandbox isn't replaced under them. */
  private jobs = 0;
  /** A move to a newer image in progress (refresh()); start() waits for it. */
  private refreshing?: Promise<void>;
  /** Set by the Runner: writes to the student's own log (student-log.ts). */
  log: StudentLogFn = () => undefined;
  /** Set by the Runner: the mentors' activity events (activity.ts). */
  record: StudentEventFn = () => undefined;
  /** Sims stopSim() was asked to stop: their ending isn't a crash. */
  private readonly stoppedSims = new WeakSet<ChildProcess>();

  constructor(
    readonly name: string,
    private readonly hostWorkspace: string,
    private readonly config: Config,
    private readonly builds: Semaphore,
    readonly runtime: ProjectRuntime = DEFAULT_RUNTIME,
    /** The newest runner image this computer has (its ID), or undefined if unknown. */
    private readonly newestImage: () => Promise<string | undefined> = async () => undefined,
  ) {
    super();
    this.control = new ControlServer(
      path.join(this.hostRunDir, 'control.sock'),
      (req) => {
        this.touch();
        if (!this.onControl) throw new Error('the training server is still starting');
        return this.onControl(req);
      },
      async () => (this.helloInfo ? this.helloInfo() : {}),
    );
  }

  /**
   * Host directory for this sandbox's sockets. Short (unix socket paths max out at 108 bytes) and
   * outside every student's workspace: <WORKSPACES_DIR>/.run/<hash of the container name>/.
   */
  get hostRunDir(): string {
    const id = crypto.createHash('sha256').update(this.name).digest('hex').slice(0, 16);
    // Local dev: nothing else needs to see it, and a checkout's WORKSPACES_DIR is often too long.
    if (this.local) return path.join(os.tmpdir(), 'frc190-run', id);
    return path.join(this.config.WORKSPACES_DIR, '.run', id);
  }

  /** The folder VS Code opens: the working copy, as code-server sees it. */
  get editorFolder(): string {
    return this.local ? this.hostWorkspace : CONTAINER_WORKSPACE;
  }

  /** code-server's unix socket, which the proxy (codeserver.ts) connects to. */
  get editorSocket(): string {
    return path.join(this.hostRunDir, 'code.sock');
  }

  /**
   * The project's VS Code user-data dir, next to the working copy (not in it): settings, UI state,
   * and the Java extension's caches, kept between sessions so the next open is warm.
   */
  get hostVscodeData(): string {
    return this.vscodeDataDir ?? path.join(path.dirname(this.hostWorkspace), '.vscode-data', path.basename(this.hostWorkspace));
  }

  /** Where the VS Code data goes, when not next to the working copy (a course folder sits inside its clone). */
  vscodeDataDir?: string;

  /** JAVA_HOME for Gradle in this project, or undefined for the default JDK. */
  private javaHome(): string | undefined {
    if (this.runtime.java !== 17) return undefined;
    return this.local ? this.config.LOCAL_JDK17_HOME : CONTAINER_JDK17;
  }

  touch(): void {
    this.lastActive = Date.now();
  }

  get idleMs(): number {
    return Date.now() - this.lastActive;
  }

  /** Counts a websocket of the student's as using this sandbox until it closes. */
  attach(sock: WebSocket): void {
    this.sockets.add(sock);
    this.touch();
    sock.once('close', () => {
      this.sockets.delete(sock);
      this.touch();
    });
  }

  /** How many of the student's websockets are open to this sandbox (0: nobody is using it). */
  get connected(): number {
    return this.sockets.size;
  }

  /** A build or lesson check is running or queued. */
  get busy(): boolean {
    return this.jobs > 0;
  }

  get isRefreshing(): boolean {
    return this.refreshing !== undefined;
  }

  /** The image the running container was started from (its ID), or undefined if it isn't running. */
  async containerImage(): Promise<string | undefined> {
    if (this.local) return undefined;
    const { code, out } = await run('docker', ['inspect', '-f', '{{.State.Running}} {{.Image}}', this.name]);
    const [state, image] = out.trim().split(' ');
    return code === 0 && state === 'true' ? image : undefined;
  }

  private get local(): boolean {
    return this.config.RUNNER_MODE === 'local';
  }

  /** Hostname other containers on the runner network (i.e. this server) use to reach it. */
  get host(): string {
    return this.local ? 'localhost' : this.name;
  }

  /** Is VS Code available for this session? (Local dev needs LOCAL_CODE_SERVER.) */
  get editorAvailable(): boolean {
    return !this.local || Boolean(this.config.LOCAL_CODE_SERVER);
  }

  /** A sandbox line in the student's log, and the same as a `sandbox` event. */
  private sandboxLog(text: string, details?: string[]): void {
    this.log(text, details);
    this.record('sandbox', { text, ...(details?.length ? { details } : {}) });
  }

  private emitEvent(e: RunnerEvent): void {
    this.emit('event', e);
    this.control.send(e);
  }

  /** JDKs JDT LS may compile against, as `java.configuration.runtimes`. */
  private runtimes(): JdkRuntime[] {
    const jdk17 = this.local ? this.config.LOCAL_JDK17_HOME : CONTAINER_JDK17;
    const list: JdkRuntime[] = [];
    if (jdk17) list.push({ name: 'JavaSE-17', path: jdk17, default: this.runtime.java === 17 });
    if (!this.local) list.push({ name: `JavaSE-${this.config.RUNNER_JAVA}`, path: CONTAINER_JDK_DEFAULT, default: this.runtime.java !== 17 });
    return list;
  }

  /** Writes VS Code's settings: the server's (every start) and the student's defaults (once). */
  private async writeSettings(): Promise<void> {
    const machine = machineSettings({
      javaHome: this.local ? undefined : CONTAINER_JDK_DEFAULT,
      runtimes: this.runtimes(),
      gradleJavaHome: this.javaHome(),
      // The runner image has these in ~/.gradle/init.d; locally they're passed to the import.
      gradleArguments: this.local
        ? [path.join(TRAINING_ROOT, 'shared', 'gradle', 'local-maven.init.gradle'), path.join(RUNNER_GRADLE_DIR, 'ide.init.gradle')].map((f) => `-I ${f}`).join(' ')
        : undefined,
      lspMemory: this.config.LSP_MEMORY,
      policy: this.runtime.policy ?? 'course',
    });
    await fs.mkdir(path.join(this.hostVscodeData, 'Machine'), { recursive: true });
    await fs.writeFile(path.join(this.hostVscodeData, 'Machine', 'settings.json'), JSON.stringify(machine, null, 2));
    const user = path.join(this.hostVscodeData, 'User', 'settings.json');
    await fs.mkdir(path.dirname(user), { recursive: true });
    await fs.writeFile(user, JSON.stringify(DEFAULT_USER_SETTINGS, null, 2), { flag: 'wx' }).catch(() => undefined);
  }

  /** Makes the host directories the container mounts (docker would create them as root), and listens for the extension. */
  async prepare(): Promise<void> {
    if (Buffer.byteLength(this.control.socketPath) > 100) {
      throw new Error(`WORKSPACES_DIR is too long for the sandbox's sockets (${this.control.socketPath}): use a shorter path, like /srv/frc190/workspaces`);
    }
    await fs.mkdir(this.hostRunDir, { recursive: true, mode: 0o700 });
    await this.writeSettings();
    await this.control.listen();
  }

  private codeServerArgs(socket: string, userData: string, extensions: string, workspace: string): string[] {
    return [
      '--auth', 'none',
      '--socket', socket,
      '--socket-mode', '600',
      '--user-data-dir', userData,
      '--extensions-dir', extensions,
      '--disable-telemetry',
      '--disable-update-check',
      '--disable-workspace-trust',
      '--disable-getting-started-override',
      workspace,
    ];
  }

  async start(): Promise<void> {
    if (this.local) return this.startLocalEditor();
    if (this.refreshing) await this.refreshing.catch(() => undefined);
    const image = await this.containerImage();
    if (image) {
      // From before an update and nobody on it (the student is opening the IDE again): start a new
      // one on the new image. Someone still on it gets refresh() instead.
      const newest = this.connected === 0 && !this.busy ? await this.newestImage() : undefined;
      if (!newest || newest === image) return this.waitForEditor();
      await this.stopSim().catch(() => undefined);
      this.sandboxLog('sandbox was on an older image: starting a new one');
    }
    await this.launch();
  }

  /**
   * Moves a sandbox in use to the newest image: warns its IDE (which saves open files), waits for
   * running builds, then replaces the container. The working copy and VS Code's data are on the host,
   * so nothing is lost; the IDE reloads VS Code when it hears `restarted`.
   */
  refresh(noticeSeconds = SANDBOX_UPDATE_NOTICE_S): Promise<void> {
    if (this.local) return Promise.resolve();
    this.refreshing ??= (async () => {
      try {
        this.emitEvent({ type: 'sandbox', event: 'restarting', seconds: noticeSeconds });
        this.sandboxLog(`server update: VS Code restarts in ${noticeSeconds} s, on the new sandbox image`);
        await sleep(noticeSeconds * 1000);
        while (this.busy) await sleep(1000);
        const hadSim = this.simRunning;
        await this.stopSim().catch(() => undefined);
        await this.launch();
        this.emitEvent({ type: 'sandbox', event: 'restarted' });
        this.sandboxLog(`VS Code restarted on the new sandbox image${hadSim ? ' (the simulation was stopped)' : ''}`);
      } finally {
        this.refreshing = undefined;
      }
    })();
    return this.refreshing;
  }

  /** Starts a new container (removing any old one) and waits for its VS Code. */
  private async launch(): Promise<void> {
    const t0 = Date.now();
    await run('docker', ['rm', '-f', this.name]);
    await fs.rm(this.editorSocket, { force: true });
    const { code, out } = await run('docker', [
      'run', '-d', '--name', this.name,
      '--network', this.config.RUNNER_NETWORK,
      '--memory', this.config.RUNNER_MEMORY,
      '--memory-swap', this.config.RUNNER_MEMORY,
      '--cpus', this.config.RUNNER_CPUS,
      '--pids-limit', '512',
      '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges',
      // code-server is PID 1's child, not PID 1: tini reaps the Gradle and sim processes that
      // `docker exec` leaves behind.
      '--init',
      '--label', 'frc190.runner=1',
      '-v', `${this.hostWorkspace}:${CONTAINER_WORKSPACE}`,
      '-v', `${this.hostVscodeData}:${CONTAINER_VSCODE_DATA}`,
      '-v', `${this.hostRunDir}:${CONTAINER_RUN}`,
      '-e', `FRC190_CONTROL=${CONTAINER_RUN}/control.sock`,
      '-w', CONTAINER_WORKSPACE,
      this.config.RUNNER_IMAGE,
      CONTAINER_CODE_SERVER,
      ...this.codeServerArgs(`${CONTAINER_RUN}/code.sock`, CONTAINER_VSCODE_DATA, CONTAINER_EXTENSIONS, CONTAINER_WORKSPACE),
    ]);
    if (code !== 0) {
      this.sandboxLog("sandbox didn't start", [out.trim()]);
      throw new Error(`failed to start runner: ${out}`);
    }
    try {
      await this.waitForEditor();
    } catch (err) {
      this.sandboxLog("sandbox started but VS Code didn't (no code-server socket after 60 s)");
      throw err;
    }
    this.sandboxLog(`sandbox started (${seconds(t0)})`);
  }

  /** Dev only: code-server on this machine, no sandbox. */
  private async startLocalEditor(): Promise<void> {
    if (!this.config.LOCAL_CODE_SERVER) return; // no VS Code; builds and sims still work
    if (this.localEditor && this.localEditor.exitCode === null) return this.waitForEditor();
    await fs.rm(this.editorSocket, { force: true });
    const bin = this.config.LOCAL_CODE_SERVER;
    const extensions = this.config.LOCAL_CODE_SERVER_EXTENSIONS ?? path.join(this.hostVscodeData, 'extensions');
    const p = spawn(bin, this.codeServerArgs(this.editorSocket, this.hostVscodeData, extensions, this.hostWorkspace), {
      cwd: this.hostWorkspace,
      env: {
        FRC190_LOCAL_MAVEN: path.join(TRAINING_ROOT, '.generated', 'maven'),
        ...process.env,
        FRC190_CONTROL: this.control.socketPath,
      },
      detached: true,
      stdio: 'ignore',
    });
    this.localEditor = p;
    await this.waitForEditor();
  }

  /** Waits until code-server accepts connections on its socket. */
  private async waitForEditor(): Promise<void> {
    if (!this.editorAvailable) return;
    const deadline = Date.now() + CODE_SERVER_START_MS;
    while (Date.now() < deadline) {
      const ok = await new Promise<boolean>((resolve) => {
        const c = net.connect(this.editorSocket);
        c.once('connect', () => {
          c.destroy();
          resolve(true);
        });
        c.once('error', () => resolve(false));
      });
      if (ok) return;
      await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error('VS Code did not start in the sandbox (no code-server socket after 60 s)');
  }

  private gradle(args: string[], extraEnv: Record<string, string> = {}): ChildProcess {
    const javaHome = this.javaHome();
    const env: Record<string, string> = { ...(javaHome ? { JAVA_HOME: javaHome } : {}), ...extraEnv };
    if (this.local) {
      // Dev only: no sandbox. detached so stopSim can kill the whole process group (Gradle + JVM).
      // The pinned GompeiLib comes from training/templates/.generated/maven (`npm run training -- gompeilib`),
      // the same way the runner image provides it.
      const localMaven = path.join(TRAINING_ROOT, '.generated', 'maven');
      const initScript = path.join(TRAINING_ROOT, 'shared', 'gradle', 'local-maven.init.gradle');
      const simScript = path.join(RUNNER_GRADLE_DIR, 'platform-sim.init.gradle');
      return spawn('./gradlew', ['--offline', '--console=plain', '-I', initScript, '-I', simScript, ...args], {
        cwd: this.hostWorkspace,
        env: { FRC190_LOCAL_MAVEN: localMaven, ...process.env, ...env },
        detached: true,
      });
    }
    const envArgs = Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]);
    return spawn('docker', ['exec', ...envArgs, this.name, './gradlew', '--offline', '--console=plain', ...args]);
  }

  /** Compiles the project and reports javac errors (the extension shows the ones the Java extension doesn't). */
  async build(opts: { why?: 'build' | 'sim' | 'debug' } = {}): Promise<{ ok: boolean; diagnostics: Diagnostic[] }> {
    this.touch();
    this.jobs++;
    const queuedAt = Date.now();
    const release = await this.builds.acquire();
    const t0 = Date.now();
    try {
      this.emitEvent({ type: 'status', state: 'building' });
      const p = this.gradle(['compileJava']);
      let out = '';
      const onData = (stream: 'stdout' | 'stderr') => (d: Buffer) => {
        out += d;
        this.emitEvent({ type: 'output', stream, text: d.toString() });
      };
      p.stdout!.on('data', onData('stdout'));
      p.stderr!.on('data', onData('stderr'));
      const code: number = await new Promise((resolve) => p.on('close', (c) => resolve(c ?? 1)));
      const diagnostics = parseJavacOutput(out, this.local ? this.hostWorkspace : CONTAINER_WORKSPACE);
      this.emitEvent({ type: 'diagnostics', diagnostics });
      this.emitEvent({ type: 'status', state: code === 0 ? 'built' : 'build-failed' });
      const waited = t0 - queuedAt >= 2000 ? `, waited ${seconds(queuedAt)} for a free build slot` : '';
      this.record('build', {
        ok: code === 0,
        ms: Date.now() - t0,
        waitedMs: t0 - queuedAt,
        why: opts.why ?? 'build',
        errors: diagnostics.filter((d) => d.severity === 'error').length,
        warnings: diagnostics.filter((d) => d.severity === 'warning').length,
        diagnostics,
        ...(code === 0 ? {} : { output: lastLines(out) }),
      });
      if (code === 0) this.log(`build OK (${seconds(t0)}${waited})`);
      else {
        const errors = diagnostics.filter((d) => d.severity === 'error').length;
        this.log(
          `build failed (${seconds(t0)}${waited}): ${errors ? plural(errors, 'error') : "no javac errors, see Gradle's output"}`,
          errors ? diagnosticLines(diagnostics) : gradleFailure(out),
        );
      }
      return { ok: code === 0, diagnostics };
    } finally {
      release();
      this.jobs--;
    }
  }

  /**
   * "Check my lesson": runs only that lesson's JUnit tests (`test -Plesson=<id>`), streaming Gradle's
   * output like a build, and reads the results back from build/test-results.
   */
  async checkLesson(lesson: string): Promise<LessonCheck & { diagnostics: Diagnostic[] }> {
    this.touch();
    this.jobs++;
    const release = await this.builds.acquire();
    const t0 = Date.now();
    try {
      this.emitEvent({ type: 'status', state: 'building' });
      await fs.rm(path.join(this.hostWorkspace, 'build', 'test-results', 'test'), { recursive: true, force: true });
      const p = this.gradle(['test', `-Plesson=${lesson}`]);
      let out = '';
      const onData = (stream: 'stdout' | 'stderr') => (d: Buffer) => {
        out += d;
        this.emitEvent({ type: 'output', stream, text: d.toString() });
      };
      p.stdout!.on('data', onData('stdout'));
      p.stderr!.on('data', onData('stderr'));
      await new Promise((resolve) => p.on('close', resolve));
      const diagnostics = parseJavacOutput(out, this.local ? this.hostWorkspace : CONTAINER_WORKSPACE);
      this.emitEvent({ type: 'diagnostics', diagnostics });
      const tests = await readLessonResults(this.hostWorkspace);
      const ran = tests !== undefined;
      this.emitEvent({ type: 'status', state: ran ? 'built' : 'build-failed' });
      const ok = ran && tests.length > 0 && tests.every((t) => t.ok);
      const took = seconds(t0);
      this.record('check', {
        lesson,
        ran,
        ok,
        ms: Date.now() - t0,
        tests: tests ?? [],
        diagnostics,
        ...(ok ? {} : { output: lastLines(out) }),
      });
      if (!ran) {
        const errors = diagnostics.filter((d) => d.severity === 'error').length;
        this.log(
          `Check my lesson ${lesson}: ${errors ? `didn't compile, ${plural(errors, 'error')}` : "the tests didn't run"} (${took})`,
          errors ? diagnosticLines(diagnostics) : gradleFailure(out),
        );
      } else if (tests.length === 0) this.log(`Check my lesson ${lesson}: no checks for this lesson (${took})`);
      else if (ok) this.log(`Check my lesson ${lesson}: all ${tests.length} pass (${took})`);
      else {
        const failing = tests.filter((t) => !t.ok);
        this.log(
          `Check my lesson ${lesson}: ${failing.length} of ${tests.length} don't pass yet (${took})`,
          failing.slice(0, LOG_DETAIL_LINES).map((t) => `✗ ${t.name}${t.message ? `: ${t.message}` : ''}`),
        );
      }
      return { ran, ok, tests: tests ?? [], diagnostics };
    } finally {
      release();
      this.jobs--;
    }
  }

  /**
   * Runs the robot program in simulation, headless: FRC190_PLATFORM_SIM switches the build.gradle templates from the
   * desktop sim GUI to halsim_ws_server, which the browser Driver Station talks to through us.
   * `debug`: the program also waits for a Java debugger on 127.0.0.1:5005 inside the sandbox
   * (platform-sim.init.gradle), which the extension attaches.
   */
  async startSim(opts: { debug?: boolean } = {}): Promise<{ ok: boolean; diagnostics: Diagnostic[] }> {
    await this.stopSim();
    const built = await this.build({ why: opts.debug ? 'debug' : 'sim' });
    if (!built.ok) return built;
    this.emitEvent({ type: 'status', state: 'sim-starting' });
    const p = this.gradle([this.runtime.simTask], { FRC190_PLATFORM_SIM: '1', ...(opts.debug ? { FRC190_DEBUG: '1' } : {}) });
    this.sim = p;
    this.simRunning = true;
    /** The end of its output, for the log if it crashes. */
    const tail: string[] = [];
    const t0 = Date.now();
    this.log(opts.debug ? 'debugging the robot code in simulation' : 'simulating the robot code');
    this.record('sim-start', { debug: opts.debug === true });
    let partial = '';
    const onData = (stream: 'stdout' | 'stderr') => (d: Buffer) => {
      const text = d.toString();
      if (text.includes('HALSimWS') || text.includes('Listening')) {
        this.emitEvent({ type: 'status', state: 'sim-running' });
      }
      this.emitEvent({ type: 'output', stream, text });
      const lines = (partial + text).split('\n');
      partial = lines.pop() ?? '';
      tail.push(...lines.filter((l) => l.trim()));
      if (tail.length > 200) tail.splice(0, tail.length - 200);
    };
    p.stdout!.on('data', onData('stdout'));
    p.stderr!.on('data', onData('stderr'));
    p.on('close', (code) => {
      const stopped = this.stoppedSims.has(p);
      if (this.sim === p) {
        this.sim = undefined;
        this.simRunning = false;
        this.emitEvent({ type: 'status', state: 'sim-stopped' });
      }
      const minutes = Math.round((Date.now() - t0) / 60_000);
      const ran = minutes >= 1 ? `after ${plural(minutes, 'minute')}` : `after ${seconds(t0)}`;
      if (stopped) {
        this.log(`simulation stopped ${ran}`);
        this.record('sim-stop', { ms: Date.now() - t0, stopped: true, output: tail.slice(-EVENT_OUTPUT_LINES) });
      } else {
        if (partial.trim()) tail.push(partial);
        this.log(`simulation ended by itself ${ran} (exit code ${code ?? '?'})`, crashLines(tail));
        this.record('sim-stop', { ms: Date.now() - t0, stopped: false, exitCode: code ?? undefined, crashed: tail.some((l) => /The robot program quit unexpectedly|Unhandled exception/.test(l)), output: tail.slice(-EVENT_OUTPUT_LINES) });
      }
    });
    return built;
  }

  /** Stops the simulation, and tells the IDE. Cleared first, so its process ending isn't announced again. */
  async stopSim(): Promise<void> {
    const p = this.sim;
    if (!p) return;
    this.stoppedSims.add(p);
    this.sim = undefined;
    this.simRunning = false;
    if (this.local) {
      try {
        process.kill(-p.pid!, 'SIGTERM');
      } catch {
        // already exited
      }
    } else {
      // Killing `docker exec` doesn't kill the process inside the container; stop the JVMs directly.
      await run('docker', ['exec', this.name, 'pkill', '-f', this.runtime.mainClass]);
      p.kill();
    }
    this.emitEvent({ type: 'status', state: 'sim-stopped' });
  }

  /** Stops the sandbox. `reason` goes in the student's log ("idle 15 min", ...). */
  async destroy(reason?: string): Promise<void> {
    await this.stopSim().catch(() => undefined);
    await this.control.close();
    if (reason && !this.local) this.sandboxLog(`sandbox stopped: ${reason}`);
    if (this.local) {
      if (this.localEditor?.pid) {
        try {
          process.kill(-this.localEditor.pid, 'SIGTERM');
        } catch {
          // already exited
        }
      }
      this.localEditor = undefined;
      return;
    }
    await run('docker', ['rm', '-f', this.name]);
  }
}

export class Runner {
  private readonly sessions = new Map<string, Session>();
  private readonly builds: Semaphore;
  private readonly reaper: NodeJS.Timeout;
  private maintaining = false;
  /** Set by the server: each student's own log (student-log.ts). */
  studentLog?: (login: string, project: string, text: string, details?: string[]) => void;
  /** Set by the server: each student's activity events (activity.ts). */
  studentEvent?: (login: string, project: string, type: string, data?: Record<string, unknown>) => void;

  /**
   * `refreshImages`: move sandboxes to a newer runner image once the update loop has pulled it (off
   * for the load test, whose sandboxes have no IDE to warn). `noticeSeconds`: the warning before.
   */
  constructor(
    private readonly config: Config,
    private readonly opts: { refreshImages?: boolean; noticeSeconds?: number } = {},
  ) {
    this.builds = new Semaphore(config.MAX_CONCURRENT_BUILDS);
    this.reaper = setInterval(() => void this.maintain(), 60_000);
    this.reaper.unref();
  }

  private imageCache?: { at: number; id?: string };

  /** The ID of the newest runner image here (platform/stack's update loop pulls it). Cached 30 s. */
  async newestImage(maxAgeMs = 30_000): Promise<string | undefined> {
    if (this.config.RUNNER_MODE === 'local') return undefined;
    if (this.imageCache && Date.now() - this.imageCache.at < maxAgeMs) return this.imageCache.id;
    const { code, out } = await run('docker', ['image', 'inspect', '-f', '{{.Id}}', this.config.RUNNER_IMAGE]);
    const id = code === 0 && out.trim() ? out.trim() : undefined;
    this.imageCache = { at: Date.now(), id };
    return id;
  }

  static containerName(login: string, course: string): string {
    return `frc190-${login}-${course}`.toLowerCase().replace(/[^a-z0-9_.-]/g, '-');
  }

  async session(login: string, course: string, hostWorkspace: string, runtime: ProjectRuntime = DEFAULT_RUNTIME, vscodeData?: string): Promise<Session> {
    const name = Runner.containerName(login, course);
    let s = this.sessions.get(name);
    if (!s) {
      s = new Session(name, hostWorkspace, this.config, this.builds, runtime, () => this.newestImage());
      s.vscodeDataDir = vscodeData;
      s.log = (text, details) => this.studentLog?.(login, course, text, details);
      s.record = (type, data) => this.studentEvent?.(login, course, type, data);
      this.sessions.set(name, s);
    }
    await s.prepare();
    await s.start();
    s.touch();
    return s;
  }

  get(login: string, course: string): Session | undefined {
    return this.sessions.get(Runner.containerName(login, course));
  }

  /** Stops and removes one student's sandbox for a project, if it's running. */
  async end(login: string, course: string, reason?: string): Promise<void> {
    const name = Runner.containerName(login, course);
    const s = this.sessions.get(name);
    if (!s) return;
    this.sessions.delete(name);
    await s.destroy(reason);
  }

  get queuedBuilds(): number {
    return this.builds.queued;
  }

  /** Every minute: idle sandboxes go, and sandboxes on an older image move to the new one. */
  async maintain(): Promise<void> {
    if (this.maintaining) return;
    this.maintaining = true;
    try {
      await this.reapIdle();
      if (this.opts.refreshImages !== false) await this.refreshStale();
    } catch {
      // docker hiccup: try again next minute
    } finally {
      this.maintaining = false;
    }
  }

  private async reapIdle(): Promise<void> {
    const limit = this.config.SIM_IDLE_MINUTES * 60_000;
    for (const [name, s] of this.sessions) {
      if (s.idleMs > limit && s.connected === 0 && !s.busy && !s.isRefreshing) {
        this.sessions.delete(name);
        await s.destroy(`nothing open for ${plural(Math.round(s.idleMs / 60_000), 'minute')}`);
      }
    }
  }

  private async refreshStale(): Promise<void> {
    if (this.config.RUNNER_MODE === 'local' || this.sessions.size === 0) return;
    const newest = await this.newestImage(0);
    if (!newest) return;
    for (const [name, s] of this.sessions) {
      if (s.isRefreshing || s.busy) continue;
      const image = await s.containerImage();
      if (!image || image === newest) continue;
      if (s.connected === 0) {
        // Nobody on it: the next open starts a new one on the new image.
        this.sessions.delete(name);
        await s.destroy('a server update has a newer one, and nothing was open (the next open starts it)');
      } else void s.refresh(this.opts.noticeSeconds).catch(() => undefined);
    }
  }

  /** Removes containers left over from a previous server run. */
  async cleanupOrphans(): Promise<void> {
    if (this.config.RUNNER_MODE === 'local') return;
    const { out } = await run('docker', ['ps', '-aq', '--filter', 'label=frc190.runner=1']);
    const ids = out.split('\n').filter(Boolean);
    if (ids.length) await run('docker', ['rm', '-f', ...ids]);
  }

  private labelCache?: { at: number; labels: Record<string, string> };

  /** The runner image's labels (version, WPILib, dependency hash), for /api/version. Cached 60 s. */
  async imageLabels(): Promise<Record<string, string>> {
    if (this.config.RUNNER_MODE === 'local') return {};
    if (this.labelCache && Date.now() - this.labelCache.at < 60_000) return this.labelCache.labels;
    let labels: Record<string, string> = {};
    try {
      const { out } = await run('docker', ['image', 'inspect', this.config.RUNNER_IMAGE, '--format', '{{json .Config.Labels}}']);
      labels = (JSON.parse(out.trim() || 'null') as Record<string, string> | null) ?? {};
    } catch {
      // Not pulled yet: nothing to show.
    }
    this.labelCache = { at: Date.now(), labels };
    return labels;
  }

  async shutdown(): Promise<void> {
    clearInterval(this.reaper);
    await Promise.all([...this.sessions.values()].map((s) => s.destroy('the server is stopping')));
  }
}
