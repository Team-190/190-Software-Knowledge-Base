/**
 * Load test: acts like N students building and simulating at once, using the server's own Runner
 * (real runner containers, the real build queue and sandbox limits), then prints timings and a
 * recommendation for MAX_CONCURRENT_BUILDS / RUNNER_MEMORY / RUNNER_CPUS.
 *
 * Run it when no students are on, from the setup page's Load test section (any server, including
 * the Windows pit computer), or on Linux: `sudo /usr/lib/frc190-training/frc190-training-ctl load-test`.
 * Both run this file inside the server container (it needs the runner network and the same
 * WORKSPACES_DIR path as the host's Docker daemon).
 *
 * Options:
 *   --students N       simulated students (default 6)
 *   --course ID        training course whose starter code they use (default horse)
 *   --lesson ID        start from this lesson's snapshot branch instead of the template's main
 *   --from DIR         copy starter code from DIR instead of cloning the template repo
 *   --minutes M        how long each round keeps the sims running (default 4)
 *   --builds 2,4,6     one round per MAX_CONCURRENT_BUILDS value (default: the configured value)
 *   --no-lsp           don't start the Java language server per student (real students have one)
 *
 * Each sandbox runs the student's VS Code (code-server), as for a real student. With no browser
 * there's no VS Code window to start the Java extension, so the load test starts the extension's
 * own JDT LS itself and does what VS Code does: initialize with the IDE's settings, then open
 * Robot.java (which imports the Gradle project, the expensive part).
 *   --force            run even if real student containers are up
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import WebSocket from 'ws';
import { githubConfigured, loadConfig, type Config } from './config.js';
import { loadCourses, loadRepos, snapshotBranch } from './courses.js';
import { GitHub } from './github.js';
import { courseRuntime } from './projects.js';
import { HALSIM_PATH, HALSIM_PORT, NT4_PORT, Runner, type RunnerEvent, type Session } from './runner.js';
import { SettingsStore } from './settings.js';
import { machineSettings } from './vscode-settings.js';

const exec = promisify(execFile);

// ---- options ---------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const opt = (name: string, def?: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};
if (flag('help') || flag('h')) {
  console.log((await fs.readFile(new URL(import.meta.url), 'utf8')).split('*/')[0]);
  process.exit(0);
}
const store = new SettingsStore(path.resolve(process.env.STATE_DIR ?? '/state'));
// A throwaway session secret: this process never serves cookies, and must not create one on disk.
const config: Config = loadConfig(process.env, { ...store.read(), sessionSecret: crypto.randomBytes(32).toString('hex') });
const local = config.RUNNER_MODE === 'local';
let students = Number(opt('students', '6'));
const courseId = opt('course', 'horse')!;
const lessonId = opt('lesson');
const fromDir = opt('from');
const minutes = Number(opt('minutes', '4'));
const buildLimits = (opt('builds') ?? String(config.MAX_CONCURRENT_BUILDS)).split(',').map(Number);
const withLsp = !flag('no-lsp');
if (local && students > 1) {
  // Every local sim listens on the same localhost ports, so only one can run.
  console.warn('RUNNER_MODE=local: running 1 student (local sims share ports 3300/5810).');
  students = 1;
}
if (![students, minutes, ...buildLimits].every((n) => Number.isFinite(n) && n > 0)) throw new Error('--students, --minutes and --builds take positive numbers');

const ROOT = path.join(config.WORKSPACES_DIR, '.loadtest');
const ROBOT_CRASH = /The robot program quit unexpectedly|Unhandled exception/;
const OVERRUN = /Loop time of [\d.]+s overrun/g;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Set by Ctrl+C: students stop editing and the current round cleans up. */
let interrupted = false;
/** Like sleep, but returns early on Ctrl+C. */
async function wait(ms: number): Promise<void> {
  const until = Date.now() + ms;
  while (!interrupted && Date.now() < until) await sleep(Math.min(1000, until - Date.now()));
}
const now = () => performance.now();
const secs = (ms: number) => ms / 1000;

// ---- safety -------------------------------------------------------------------------------------
if (!local && !flag('force')) {
  const { stdout } = await exec('docker', ['ps', '--filter', 'label=frc190.runner=1', '--format', '{{.Names}}']);
  const real = stdout.split('\n').filter((n) => n && !n.includes('loadtest-'));
  if (real.length) {
    console.error(`Students are using the server (${real.length} sandbox(es): ${real.slice(0, 5).join(', ')}). Run this when nobody is on, or pass --force.`);
    process.exit(1);
  }
}

// ---- starter code -------------------------------------------------------------------------------
const template = path.join(ROOT, 'template');
async function prepareTemplate(): Promise<void> {
  await fs.rm(ROOT, { recursive: true, force: true });
  await fs.mkdir(ROOT, { recursive: true });
  if (fromDir) {
    await fs.cp(fromDir, template, { recursive: true, filter: (src) => !/[/\\](build|\.gradle)$/.test(src) });
    return;
  }
  const course = loadCourses(config.TRAINING_DIR).get(courseId);
  if (!course) throw new Error(`no course ${courseId} in ${config.TRAINING_DIR}`);
  if (!githubConfigured(config)) throw new Error('GitHub is not set up on this server: pass --from <dir> with a project to use');
  // Snapshot branches hold one course folder each; main holds every course, so take its folder.
  const { template: templateRepo } = loadRepos(config.TRAINING_DIR);
  const url = await new GitHub(config).authedUrl(templateRepo);
  const branch = lessonId ? snapshotBranch(course, lessonId) : 'main';
  console.log(`Cloning ${templateRepo} (${branch})…`);
  const clone = path.join(ROOT, 'clone');
  await exec('git', ['clone', '--quiet', '--depth', '1', '--branch', branch, url, clone]);
  await fs.rename(path.join(clone, course.folder), template);
  await fs.rm(clone, { recursive: true, force: true });
}

// ---- measurements -------------------------------------------------------------------------------
type StudentResult = {
  id: number;
  containerUp?: number;
  coldBuild?: number;
  coldQueue?: number;
  simUp?: number;
  firstNt?: number;
  ntPerSec?: number;
  warmBuilds: number[];
  warmQueues: number[];
  overrunsPerMin?: number;
  crashed: boolean;
  error?: string;
};
type Sample = { t: number; load1: number; freeMem: number; containers: Record<string, { cpu: number; mem: number; limit: number }> };

const UNITS: Record<string, number> = { B: 1, KB: 1e3, KIB: 1024, MB: 1e6, MIB: 1024 ** 2, GB: 1e9, GIB: 1024 ** 3, TB: 1e12, TIB: 1024 ** 4 };
function bytes(s: string): number {
  const m = /([\d.]+)\s*([a-zA-Z]+)/.exec(s.trim());
  return m ? Number(m[1]) * (UNITS[m[2].toUpperCase()] ?? 1) : 0;
}

async function sample(): Promise<Sample> {
  const s: Sample = { t: Date.now(), load1: os.loadavg()[0], freeMem: os.freemem(), containers: {} };
  if (local) return s;
  const { stdout } = await exec('docker', ['stats', '--no-stream', '--format', '{{json .}}']).catch(() => ({ stdout: '' }));
  for (const line of stdout.split('\n').filter(Boolean)) {
    const r = JSON.parse(line) as { Name: string; CPUPerc: string; MemUsage: string };
    if (!r.Name.includes('loadtest-')) continue;
    const [used, limit] = r.MemUsage.split('/');
    s.containers[r.Name] = { cpu: parseFloat(r.CPUPerc), mem: bytes(used), limit: bytes(limit) };
  }
  return s;
}

/** Runs s.build(), timing the wait for a build slot ('building' fires once one is free). */
async function timedBuild(s: Session): Promise<{ total: number; queue: number; ok: boolean }> {
  const t0 = now();
  let started = t0;
  const onEvent = (e: RunnerEvent) => {
    if (e.type === 'status' && e.state === 'building' && started === t0) started = now();
  };
  s.on('event', onEvent);
  try {
    const r = await s.build();
    return { total: now() - t0, queue: started - t0, ok: r.ok };
  } finally {
    s.off('event', onEvent);
  }
}

function connect(url: string, protocols: string[] = []): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, protocols);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

async function connectRetry(url: string, protocols: string[], untilMs: number): Promise<WebSocket> {
  for (;;) {
    try {
      return await connect(url, protocols);
    } catch (err) {
      if (now() > untilMs) throw err;
      await sleep(1000);
    }
  }
}

async function student(runner: Runner, id: number, endAt: number): Promise<StudentResult> {
  const r: StudentResult = { id, warmBuilds: [], warmQueues: [], crashed: false };
  const login = `loadtest-${id}`;
  const dir = path.join(ROOT, `s${id}`);
  let halsim: WebSocket | undefined;
  let nt: WebSocket | undefined;
  let pump: NodeJS.Timeout | undefined;
  let lsp: ChildProcess | undefined;
  try {
    await sleep(Math.random() * 10_000); // students don't all click at the same moment
    await fs.cp(template, dir, { recursive: true });
    const robotJava = (await exec('grep', ['-rl', '--include=Robot.java', 'class Robot', path.join(dir, 'src')])).stdout.split('\n')[0];

    let t = now();
    const s = await runner.session(login, courseId, dir, courseRuntime(config.TRAINING_DIR, courseId));
    r.containerUp = now() - t;

    let overruns = 0;
    let simStartedAt = 0;
    s.on('event', (e: RunnerEvent) => {
      if (e.type !== 'output') return;
      if (simStartedAt) overruns += e.text.match(OVERRUN)?.length ?? 0;
      if (ROBOT_CRASH.test(e.text)) r.crashed = true;
    });
    if (withLsp && !local) lsp = startLanguageServer(s, path.relative(dir, robotJava), await fs.readFile(robotJava, 'utf8'));

    const cold = await timedBuild(s);
    r.coldBuild = cold.total;
    r.coldQueue = cold.queue;
    if (!cold.ok) throw new Error('cold build failed');

    t = now();
    const simRunning = new Promise<void>((resolve) =>
      s.on('event', (e: RunnerEvent) => e.type === 'status' && e.state === 'sim-running' && resolve()),
    );
    const started = await s.startSim();
    if (!started.ok) throw new Error('sim build failed');
    await Promise.race([simRunning, sleep(120_000)]);
    halsim = await connectRetry(`ws://${s.host}:${HALSIM_PORT}${HALSIM_PATH}`, [], now() + 60_000);
    r.simUp = now() - t;
    simStartedAt = now();

    // Driver Station: enabled teleop, joystick 0 driving in a slow circle.
    const send = (type: string, device: string, data: object) => halsim!.readyState === WebSocket.OPEN && halsim!.send(JSON.stringify({ type, device, data }));
    send('DriverStation', '', { '>enabled': true, '>robotMode': 2, '>station': 'blue1', '>ds': true, '>new_data': true });
    pump = setInterval(() => {
      const k = now() / 1000;
      send('Joystick', '0', { '>axes': [0.5 * Math.sin(k), 0.5 * Math.cos(k), 0, 0, 0, 0], '>buttons': Array(10).fill(false), '>povs': [-1] });
      send('DriverStation', '', { '>new_data': true });
    }, 20);

    // AdvantageScope: NT4, everything AdvantageKit publishes.
    let ntMsgs = 0;
    let ntFirstAt = 0;
    nt = await connectRetry(`ws://${s.host}:${NT4_PORT}/nt/loadtest`, ['v4.1.networktables.first.wpi.edu'], now() + 30_000);
    nt.send(JSON.stringify([{ method: 'subscribe', params: { topics: ['/AdvantageKit/'], subuid: 1, options: { prefix: true, all: true } } }]));
    nt.on('message', (_d, isBinary) => {
      if (!isBinary) return;
      ntMsgs++;
      if (!ntFirstAt) ntFirstAt = now();
    });

    // Keep editing and rebuilding while the sim runs, like a student would.
    while (now() < endAt && !r.crashed && !interrupted) {
      await wait(Math.min(45_000 + Math.random() * 45_000, Math.max(0, endAt - now())));
      if (now() >= endAt || interrupted) break;
      await fs.appendFile(robotJava, `\n// load test edit ${Date.now()}\n`);
      const warm = await timedBuild(s);
      r.warmBuilds.push(warm.total);
      r.warmQueues.push(warm.queue);
    }
    const ranMs = now() - simStartedAt;
    r.firstNt = ntFirstAt ? ntFirstAt - simStartedAt : undefined;
    r.ntPerSec = ntMsgs / secs(ranMs);
    r.overrunsPerMin = overruns / (ranMs / 60_000);
  } catch (err) {
    r.error = (err as Error).message.slice(0, 200);
  } finally {
    clearInterval(pump);
    lsp?.kill();
    halsim?.close();
    nt?.close();
  }
  return r;
}

// ---- the Java language server, as VS Code's Java extension runs it -------------------------------

/** "java.import.gradle.offline.enabled" style keys → the nested object JDT LS reads. */
function nest(flat: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (!key.startsWith('java.')) continue;
    const parts = key.split('.');
    let o = out;
    for (const p of parts.slice(0, -1)) o = (o[p] ??= {}) as Record<string, unknown>;
    o[parts[parts.length - 1]] = value;
  }
  return out;
}

function lspFrame(msg: object): Buffer {
  const body = Buffer.from(JSON.stringify(msg), 'utf8');
  return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii'), body]);
}

/**
 * Starts JDT LS in the sandbox (runner-image/jdtls-launch.sh), initializes it on /workspace with
 * the IDE's Java settings, and opens one file. Answers its requests with nothing (no client UI).
 */
function startLanguageServer(s: Session, file: string, text: string): ChildProcess {
  const settings = machineSettings({
    javaHome: '/opt/java/openjdk',
    runtimes: [{ name: `JavaSE-${config.RUNNER_JAVA}`, path: '/opt/java/openjdk', default: true }],
    gradleJavaHome: s.runtime.java === 17 ? '/opt/jdk17' : undefined,
    lspMemory: config.LSP_MEMORY,
    policy: 'course',
  });
  const p = spawn('docker', [
    'exec', '-i', '-e', `LSP_MEMORY=${config.LSP_MEMORY}`, '-e', 'JDTLS_DATA=/home/runner/.local/share/code-server/loadtest-jdtls',
    s.name, 'sh', '/opt/frc190/jdtls-launch.sh',
  ]);
  let buf = Buffer.alloc(0);
  p.stdout.on('data', (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      const len = Number(/Content-Length:\s*(\d+)/i.exec(buf.subarray(0, end).toString('ascii'))?.[1] ?? 0);
      if (buf.length < end + 4 + len) return;
      const msg = JSON.parse(buf.subarray(end + 4, end + 4 + len).toString('utf8')) as { id?: number; method?: string };
      buf = buf.subarray(end + 4 + len);
      if (msg.id !== undefined && msg.method) p.stdin.write(lspFrame({ jsonrpc: '2.0', id: msg.id, result: null }));
    }
  });
  p.stdin.on('error', () => undefined);
  const uri = `file:///workspace/${file}`;
  p.stdin.write(lspFrame({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { processId: null, rootUri: 'file:///workspace', capabilities: {}, initializationOptions: { settings: nest(settings) } },
  }));
  p.stdin.write(lspFrame({ jsonrpc: '2.0', method: 'initialized', params: {} }));
  p.stdin.write(lspFrame({ jsonrpc: '2.0', method: 'textDocument/didOpen', params: { textDocument: { uri, languageId: 'java', version: 1, text } } }));
  return p;
}

// ---- rounds -------------------------------------------------------------------------------------
type Round = { maxBuilds: number; students: StudentResult[]; samples: Sample[] };

async function round(maxBuilds: number): Promise<Round> {
  console.log(`\n=== ${students} student(s), MAX_CONCURRENT_BUILDS=${maxBuilds}, ${minutes} min ===`);
  const runner = new Runner({ ...config, MAX_CONCURRENT_BUILDS: maxBuilds }, { refreshImages: false });
  const samples: Sample[] = [];
  let sampling = true;
  const sampler = (async () => {
    while (sampling) {
      samples.push(await sample());
      await sleep(5000);
    }
  })();
  const t0 = now();
  // Each student's sim window starts once its own sim is up; the round ends `minutes` after the
  // slowest start would plausibly be done (cold builds included).
  const endAt = t0 + 3 * 60_000 + minutes * 60_000;
  try {
    const results = await Promise.all(Array.from({ length: students }, (_, i) => student(runner, i + 1, endAt)));
    return { maxBuilds, students: results, samples };
  } finally {
    sampling = false;
    await sampler;
    await runner.shutdown();
    for (let i = 1; i <= students; i++) await fs.rm(path.join(ROOT, `s${i}`), { recursive: true, force: true });
    await fs.rm(path.join(ROOT, '.vscode-data'), { recursive: true, force: true });
  }
}

// ---- report -------------------------------------------------------------------------------------
function stats(xs: (number | undefined)[]): { p50: number; p95: number; max: number } | undefined {
  const v = xs.filter((x): x is number => x !== undefined).sort((a, b) => a - b);
  if (!v.length) return undefined;
  const at = (q: number) => v[Math.round(q * (v.length - 1))];
  return { p50: at(0.5), p95: at(0.95), max: v[v.length - 1] };
}
const fmtS = (ms?: { p50: number; p95: number; max: number }) => (ms ? `${secs(ms.p50).toFixed(1)} / ${secs(ms.p95).toFixed(1)} / ${secs(ms.max).toFixed(1)} s` : '—');
const gib = (b: number) => `${(b / 1024 ** 3).toFixed(2)} GiB`;

type Verdict = { maxBuilds: number; ok: boolean; reasons: string[] };
const RAM_LOW = 'host RAM under 10% free';
// Docker Desktop and the Windows pit computer run on WSL2's kernel; its VM size is set in the app.
const onWsl = /microsoft/i.test(os.release());
let peakAll = 0;

function report(r: Round): Verdict {
  const st = r.students;
  const warm = stats(st.flatMap((s) => s.warmBuilds));
  const lines: [string, string][] = [
    ['container start', fmtS(stats(st.map((s) => s.containerUp)))],
    ['cold build', fmtS(stats(st.map((s) => s.coldBuild)))],
    ['  waiting for a build slot', fmtS(stats(st.map((s) => s.coldQueue)))],
    ['warm build (edit while sim runs)', fmtS(warm)],
    ['  waiting for a build slot', fmtS(stats(st.flatMap((s) => s.warmQueues)))],
    ['sim start (build + launch)', fmtS(stats(st.map((s) => s.simUp)))],
    ['first AdvantageScope data', fmtS(stats(st.map((s) => s.firstNt)))],
  ];
  const overruns = stats(st.map((s) => s.overrunsPerMin));
  const ntRate = stats(st.map((s) => s.ntPerSec));
  lines.push(['sim loop overruns / min', overruns ? `${overruns.p50.toFixed(1)} median, ${overruns.max.toFixed(1)} worst` : '—']);
  lines.push(['AdvantageScope frames / s each', ntRate ? `${ntRate.p50.toFixed(0)} median, ${ntRate.p50 ? (ntRate.max / ntRate.p50).toFixed(1) : '—'}x spread` : '—']);

  const total = os.totalmem();
  const minFree = Math.min(...r.samples.map((x) => x.freeMem));
  const peakLoad = Math.max(...r.samples.map((x) => x.load1));
  const perContainerPeak = new Map<string, { mem: number; limit: number; cpu: number }>();
  let peakTotal = 0;
  for (const smp of r.samples) {
    let sum = 0;
    for (const [name, c] of Object.entries(smp.containers)) {
      sum += c.mem;
      const p = perContainerPeak.get(name) ?? { mem: 0, limit: c.limit, cpu: 0 };
      perContainerPeak.set(name, { mem: Math.max(p.mem, c.mem), limit: c.limit, cpu: Math.max(p.cpu, c.cpu) });
    }
    peakTotal = Math.max(peakTotal, sum);
  }
  peakAll = Math.max(peakAll, peakTotal);
  const peaks = [...perContainerPeak.values()];
  const worstMem = peaks.length ? Math.max(...peaks.map((p) => p.mem / p.limit)) : 0;
  if (peaks.length) {
    lines.push(['sandbox memory, worst peak', `${gib(Math.max(...peaks.map((p) => p.mem)))} of ${gib(peaks[0].limit)} (${(worstMem * 100).toFixed(0)}%)`]);
    lines.push(['all sandboxes together, peak', gib(peakTotal)]);
    lines.push(['sandbox CPU, worst peak', `${Math.max(...peaks.map((p) => p.cpu)).toFixed(0)}% (limit ${Number(config.RUNNER_CPUS) * 100}%)`]);
  }
  lines.push(['host free RAM, lowest', `${gib(minFree)} of ${gib(total)} (${((minFree / total) * 100).toFixed(0)}%)`]);
  lines.push(['host load, peak (1 min avg)', `${peakLoad.toFixed(1)} on ${os.cpus().length} CPUs`]);

  console.log('                                  p50 / p95 / max');
  for (const [k, v] of lines) console.log(`  ${k.padEnd(34)}${v}`);
  for (const s of st.filter((x) => x.error || x.crashed)) console.log(`  student ${s.id}: ${s.crashed ? 'robot program crashed' : ''}${s.error ? ` error: ${s.error}` : ''}`);

  const reasons: string[] = [];
  if (st.some((s) => s.error)) reasons.push('a student hit an error');
  if (st.some((s) => s.crashed)) reasons.push('a robot program crashed');
  if (minFree / total < 0.1) reasons.push(RAM_LOW);
  if ((overruns?.p50 ?? 0) > 5) reasons.push('sims overrun their 20 ms loop more than 5x/min');
  if (warm && secs(warm.p95) > 30) reasons.push('warm builds over 30 s (p95)');
  if (worstMem > 0.9) reasons.push('a sandbox used over 90% of RUNNER_MEMORY');
  return { maxBuilds: r.maxBuilds, ok: reasons.length === 0, reasons };
}

// ---- main ---------------------------------------------------------------------------------------
process.on('SIGINT', () => {
  if (interrupted) process.exit(130);
  interrupted = true;
  console.log('\nStopping after cleanup… (Ctrl+C again to quit now, leaving loadtest containers behind)');
});

console.log(
  `Load test: ${students} student(s), course ${courseId}, ${local ? 'no sandboxes (RUNNER_MODE=local)' : `sandboxes ${config.RUNNER_MEMORY} / ${config.RUNNER_CPUS} CPU`}, ` +
    `${withLsp ? 'with' : 'no'} language servers, host ${gib(os.totalmem())} RAM / ${os.cpus().length} CPUs.`,
);
await prepareTemplate();
const rounds: Round[] = [];
const verdicts: Verdict[] = [];
try {
  for (const n of buildLimits) {
    if (interrupted) break;
    const r = await round(n);
    rounds.push(r);
    verdicts.push(report(r));
  }
} finally {
  await fs.rm(template, { recursive: true, force: true });
}

const file = path.join(ROOT, `report-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
await fs.writeFile(file, JSON.stringify({ students, course: courseId, minutes, config: { RUNNER_MEMORY: config.RUNNER_MEMORY, RUNNER_CPUS: config.RUNNER_CPUS }, rounds }, null, 2));

console.log('\n=== Recommendation ===');
const good = verdicts.filter((v) => v.ok);
if (good.length) {
  const best = Math.max(...good.map((v) => v.maxBuilds));
  console.log(`MAX_CONCURRENT_BUILDS=${best} handled ${students} student${students === 1 ? '' : 's'}. Set it in the app's Settings (or .env) and restart.`);
} else {
  console.log(`No setting handled ${students} students cleanly:`);
  for (const v of verdicts) console.log(`  MAX_CONCURRENT_BUILDS=${v.maxBuilds}: ${v.reasons.join('; ')}`);
  const ramOnly = verdicts.length > 0 && verdicts.every((v) => v.reasons.length === 1 && v.reasons[0] === RAM_LOW);
  if (ramOnly && onWsl) {
    console.log(
      `Only memory ran short: the server sees ${gib(os.totalmem())}. Raise the app's Settings → Memory limit ` +
        `(the sandboxes peaked near ${gib(peakAll)}; leave about 15% free), restart, and run this again.`,
    );
  } else if (ramOnly) {
    console.log(`Only memory ran short (${gib(os.totalmem())} on this server). Add RAM, or run fewer students to find this server's limit.`);
  } else {
    console.log('Run fewer students to find this server\'s limit, or give it more RAM/CPU.');
  }
}
for (const v of verdicts.filter((x) => x.reasons.includes('a sandbox used over 90% of RUNNER_MEMORY'))) {
  console.log(`(MAX_CONCURRENT_BUILDS=${v.maxBuilds}) Raise RUNNER_MEMORY: a sandbox came within 10% of ${config.RUNNER_MEMORY}.`);
}
console.log(`Full numbers: ${file}`);
process.exit(0);
