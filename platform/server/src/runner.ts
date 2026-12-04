import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import type { Config } from './config.js';
import { parseJavacOutput, type Diagnostic } from './diagnostics.js';

/** Where the workspace is mounted inside runner containers. */
export const CONTAINER_WORKSPACE = '/workspace';
/** halsim_ws_server's default port and path. */
export const HALSIM_PORT = 3300;
export const HALSIM_PATH = '/wpilibws';
/** NT4 server port in a simulated robot program. */
export const NT4_PORT = 5810;
/**
 * Gradle task that runs the robot program in simulation. GradleRIO 2027 renamed `simulateJava`
 * to the standard `run`.
 */
/** This repo's training/ directory (dev runner only). */
const TRAINING_ROOT = path.resolve(import.meta.dirname, '../../../training');

export const SIM_TASK = 'run';

export type RunnerEvent =
  | { type: 'output'; stream: 'stdout' | 'stderr'; text: string }
  | { type: 'status'; state: 'building' | 'built' | 'build-failed' | 'sim-starting' | 'sim-running' | 'sim-stopped' }
  | { type: 'diagnostics'; diagnostics: Diagnostic[] };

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
 * One sandboxed container per active student+course. It stays up while the student has the IDE
 * open so the Gradle daemon stays warm (builds go from tens of seconds cold to a few seconds), and
 * is removed after SIM_IDLE_MINUTES with no activity.
 *
 * Sandbox: no internet (internal Docker network shared only with this server), memory/CPU/PID
 * limits, all capabilities dropped, non-root user, only the student's own workspace mounted.
 */
export class Session extends EventEmitter {
  private sim?: ChildProcess;
  private lastActive = Date.now();
  simRunning = false;

  constructor(
    readonly name: string,
    private readonly hostWorkspace: string,
    private readonly config: Config,
    private readonly builds: Semaphore,
  ) {
    super();
  }

  touch(): void {
    this.lastActive = Date.now();
  }

  get idleMs(): number {
    return Date.now() - this.lastActive;
  }

  private get local(): boolean {
    return this.config.RUNNER_MODE === 'local';
  }

  /** Hostname other containers on the runner network (i.e. this server) use to reach it. */
  get host(): string {
    return this.local ? 'localhost' : this.name;
  }

  private emitEvent(e: RunnerEvent): void {
    this.emit('event', e);
  }

  async start(): Promise<void> {
    if (this.local) return;
    const running = await run('docker', ['inspect', '-f', '{{.State.Running}}', this.name]);
    if (running.code === 0 && running.out.trim() === 'true') return;
    await run('docker', ['rm', '-f', this.name]);
    const { code, out } = await run('docker', [
      'run', '-d', '--name', this.name,
      '--network', this.config.RUNNER_NETWORK,
      '--memory', this.config.RUNNER_MEMORY,
      '--memory-swap', this.config.RUNNER_MEMORY,
      '--cpus', this.config.RUNNER_CPUS,
      '--pids-limit', '512',
      '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges',
      '--label', 'frc190.runner=1',
      '-v', `${this.hostWorkspace}:${CONTAINER_WORKSPACE}`,
      '-w', CONTAINER_WORKSPACE,
      this.config.RUNNER_IMAGE,
      'sleep', 'infinity',
    ]);
    if (code !== 0) throw new Error(`failed to start runner: ${out}`);
  }

  private gradle(args: string[], env: Record<string, string> = {}): ChildProcess {
    if (this.local) {
      // Dev only: no sandbox. detached so stopSim can kill the whole process group (Gradle + JVM).
      // The pinned GompeiLib comes from training/.generated/maven (`npm run training -- gompeilib`),
      // the same way the runner image provides it.
      const localMaven = path.join(TRAINING_ROOT, '.generated', 'maven');
      const initScript = path.join(TRAINING_ROOT, 'shared', 'gradle', 'local-maven.init.gradle');
      return spawn('./gradlew', ['--offline', '--console=plain', '-I', initScript, ...args], {
        cwd: this.hostWorkspace,
        env: { FRC190_LOCAL_MAVEN: localMaven, ...process.env, ...env },
        detached: true,
      });
    }
    const envArgs = Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]);
    return spawn('docker', ['exec', ...envArgs, this.name, './gradlew', '--offline', '--console=plain', ...args]);
  }

  /** Compiles the project and reports javac errors as editor diagnostics. */
  async build(): Promise<{ ok: boolean; diagnostics: Diagnostic[] }> {
    this.touch();
    const release = await this.builds.acquire();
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
      return { ok: code === 0, diagnostics };
    } finally {
      release();
    }
  }

  /**
   * Runs the robot program in simulation, headless: FRC190_PLATFORM_SIM switches the build.gradle templates from the
   * desktop sim GUI to halsim_ws_server, which the browser Driver Station talks to through us.
   */
  async startSim(): Promise<{ ok: boolean; diagnostics: Diagnostic[] }> {
    await this.stopSim();
    const built = await this.build();
    if (!built.ok) return built;
    this.emitEvent({ type: 'status', state: 'sim-starting' });
    const p = this.gradle([SIM_TASK], { FRC190_PLATFORM_SIM: '1' });
    this.sim = p;
    this.simRunning = true;
    const onData = (stream: 'stdout' | 'stderr') => (d: Buffer) => {
      const text = d.toString();
      if (text.includes('HALSimWS') || text.includes('Listening')) {
        this.emitEvent({ type: 'status', state: 'sim-running' });
      }
      this.emitEvent({ type: 'output', stream, text });
    };
    p.stdout!.on('data', onData('stdout'));
    p.stderr!.on('data', onData('stderr'));
    p.on('close', () => {
      if (this.sim === p) {
        this.sim = undefined;
        this.simRunning = false;
        this.emitEvent({ type: 'status', state: 'sim-stopped' });
      }
    });
    return built;
  }

  async stopSim(): Promise<void> {
    if (!this.sim) return;
    if (this.local) {
      try {
        process.kill(-this.sim.pid!, 'SIGTERM');
      } catch {
        // already exited
      }
      this.sim = undefined;
      this.simRunning = false;
      return;
    }
    // Killing `docker exec` doesn't kill the process inside the container; stop the JVMs directly.
    await run('docker', ['exec', this.name, 'pkill', '-f', 'first.Main']);
    this.sim.kill();
    this.sim = undefined;
    this.simRunning = false;
  }

  async destroy(): Promise<void> {
    await this.stopSim().catch(() => undefined);
    if (this.local) return;
    await run('docker', ['rm', '-f', this.name]);
  }
}

export class Runner {
  private readonly sessions = new Map<string, Session>();
  private readonly builds: Semaphore;
  private readonly reaper: NodeJS.Timeout;

  constructor(private readonly config: Config) {
    this.builds = new Semaphore(config.MAX_CONCURRENT_BUILDS);
    this.reaper = setInterval(() => this.reapIdle(), 60_000);
    this.reaper.unref();
  }

  static containerName(login: string, course: string): string {
    return `frc190-${login}-${course}`.toLowerCase().replace(/[^a-z0-9_.-]/g, '-');
  }

  async session(login: string, course: string, hostWorkspace: string): Promise<Session> {
    const name = Runner.containerName(login, course);
    let s = this.sessions.get(name);
    if (!s) {
      s = new Session(name, hostWorkspace, this.config, this.builds);
      this.sessions.set(name, s);
    }
    await s.start();
    s.touch();
    return s;
  }

  get(login: string, course: string): Session | undefined {
    return this.sessions.get(Runner.containerName(login, course));
  }

  get queuedBuilds(): number {
    return this.builds.queued;
  }

  private async reapIdle(): Promise<void> {
    const limit = this.config.SIM_IDLE_MINUTES * 60_000;
    for (const [name, s] of this.sessions) {
      if (s.idleMs > limit && s.listenerCount('event') === 0) {
        this.sessions.delete(name);
        await s.destroy();
      }
    }
  }

  /** Removes containers left over from a previous server run. */
  async cleanupOrphans(): Promise<void> {
    if (this.config.RUNNER_MODE === 'local') return;
    const { out } = await run('docker', ['ps', '-aq', '--filter', 'label=frc190.runner=1']);
    const ids = out.split('\n').filter(Boolean);
    if (ids.length) await run('docker', ['rm', '-f', ...ids]);
  }

  async shutdown(): Promise<void> {
    clearInterval(this.reaper);
    await Promise.all([...this.sessions.values()].map((s) => s.destroy()));
  }
}
