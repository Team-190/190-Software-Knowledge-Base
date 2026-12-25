import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { WebSocket } from 'ws';
import { loadConfig } from '../src/config.js';
import { crashLines, gradleFailure, Runner, type RunnerEvent } from '../src/runner.js';

/**
 * A stand-in for `docker` on PATH: one container, whose state lives in $FAKE_DOCKER. `run` starts a
 * listener on the sandbox's code-server socket, so the runner sees VS Code come up.
 */
const FAKE_DOCKER = `#!/bin/sh
d="$FAKE_DOCKER"
echo "$*" >> "$d/log"
case "$1" in
  inspect) [ -f "$d/container" ] || exit 1; cat "$d/container" ;;
  image) cat "$d/image" ;;
  rm)
    rm -f "$d/container"
    [ -f "$d/listener.pid" ] && kill "$(cat "$d/listener.pid")" 2>/dev/null
    rm -f "$d/listener.pid" ;;
  run)
    for a in "$@"; do case "$a" in *:/run/frc190) run="\${a%:/run/frc190}" ;; esac; done
    echo "true $(cat "$d/image")" > "$d/container"
    node -e 'require("net").createServer((s) => s.end()).listen(process.argv[1])' "$run/code.sock" >/dev/null 2>&1 &
    echo $! > "$d/listener.pid"
    echo container-id ;;
  exec)
    # A simulation runs until it's killed; anything else (a build, pkill) is done at once.
    case "$*" in *FRC190_PLATFORM_SIM*) exec sleep 30 ;; esac ;;
esac
exit 0
`;

let tmp: string;
let dockerDir: string;
let runner: Runner | undefined;
const savedPath = process.env.PATH;

const setImage = (id: string) => fs.writeFileSync(path.join(dockerDir, 'image'), id);
const container = () => fs.readFileSync(path.join(dockerDir, 'container'), 'utf8').trim();
const hasContainer = () => fs.existsSync(path.join(dockerDir, 'container'));
const runs = () => fs.readFileSync(path.join(dockerDir, 'log'), 'utf8').split('\n').filter((l) => l.startsWith('run ')).length;
/** A browser websocket: only what Session.attach uses. */
const socket = () => new EventEmitter() as unknown as WebSocket & EventEmitter;

function makeRunner(env: Record<string, string> = {}, opts: { noticeSeconds?: number } = {}): Runner {
  const config = loadConfig({ SESSION_SECRET: 's'.repeat(32), API_ORIGIN: 'http://127.0.0.1:1', WORKSPACES_DIR: path.join(tmp, 'ws'), ...env }, {});
  runner = new Runner(config, { noticeSeconds: 0, ...opts });
  return runner;
}

function open(r: Runner) {
  const ws = path.join(tmp, 'ws', 'alice', 'horse');
  fs.mkdirSync(ws, { recursive: true });
  return r.session('alice', 'horse', ws);
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'frc190-runner-'));
  dockerDir = path.join(tmp, 'docker');
  const bin = path.join(tmp, 'bin');
  fs.mkdirSync(dockerDir);
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'docker'), FAKE_DOCKER, { mode: 0o755 });
  fs.writeFileSync(path.join(dockerDir, 'log'), '');
  process.env.FAKE_DOCKER = dockerDir;
  process.env.PATH = `${bin}:${savedPath}`;
  setImage('sha256:old');
});

afterEach(async () => {
  await runner?.shutdown();
  runner = undefined;
  process.env.PATH = savedPath;
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('runner sandboxes', () => {
  it('tells the IDE once when a simulation is stopped', async () => {
    const s = await open(makeRunner());
    const states: string[] = [];
    s.on('event', (e: RunnerEvent) => e.type === 'status' && states.push(e.state));
    expect((await s.startSim()).ok).toBe(true);
    expect(s.simRunning).toBe(true);
    await s.stopSim();
    await new Promise((r) => setTimeout(r, 200)); // its process ending isn't a second one
    expect(s.simRunning).toBe(false);
    expect(states.filter((x) => x === 'sim-stopped')).toHaveLength(1);
  });

  it('reuses a running sandbox that is on the newest image', async () => {
    const r = makeRunner();
    await open(r);
    await open(r);
    expect(runs()).toBe(1);
  });

  it('starts a new sandbox on reopen after an update, when nobody is on the old one', async () => {
    const r = makeRunner();
    await open(r);
    setImage('sha256:new');
    await r.newestImage(0);
    await open(r);
    expect(runs()).toBe(2);
    expect(container()).toBe('true sha256:new');
  });

  it("keeps a sandbox someone is on when they open another tab, and moves it after a warning", async () => {
    const r = makeRunner();
    const s = await open(r);
    s.attach(socket());
    setImage('sha256:new');
    await r.newestImage(0);
    await open(r);
    expect(runs()).toBe(1);

    const events: RunnerEvent[] = [];
    s.on('event', (e: RunnerEvent) => events.push(e));
    await r.maintain();
    await expect.poll(() => events.some((e) => e.type === 'sandbox' && e.event === 'restarted')).toBe(true);
    expect(events.filter((e) => e.type === 'sandbox').map((e) => e.type === 'sandbox' && e.event)).toEqual(['restarting', 'restarted']);
    expect(container()).toBe('true sha256:new');
    expect(r.get('alice', 'horse')).toBe(s);
  });

  it('removes a sandbox on an old image that nobody is on', async () => {
    const r = makeRunner();
    await open(r);
    setImage('sha256:new');
    await r.maintain();
    expect(hasContainer()).toBe(false);
    expect(r.get('alice', 'horse')).toBeUndefined();
  });

  it('removes idle sandboxes once nothing is connected, and keeps connected ones', async () => {
    const r = makeRunner({ SIM_IDLE_MINUTES: '0' });
    const s = await open(r);
    const sock = socket();
    s.attach(sock);
    await new Promise((res) => setTimeout(res, 5));
    await r.maintain();
    expect(hasContainer()).toBe(true);

    sock.emit('close');
    await new Promise((res) => setTimeout(res, 5));
    await r.maintain();
    expect(hasContainer()).toBe(false);
    expect(r.get('alice', 'horse')).toBeUndefined();
  });
});

describe("the student's log", () => {
  it('records the sandbox starting, builds, and why it stopped', async () => {
    const r = makeRunner({ SIM_IDLE_MINUTES: '0' });
    const lines: string[] = [];
    r.studentLog = (login, project, text) => lines.push(`${login} ${project} ${text}`);
    const s = await open(r);
    await s.build(); // the fake docker exec exits 0
    await new Promise((res) => setTimeout(res, 5));
    await r.maintain();
    expect(lines[0]).toMatch(/^alice horse sandbox started \(\d+ s\)$/);
    expect(lines[1]).toMatch(/^alice horse build OK \(\d+ s\)$/);
    expect(lines[2]).toBe('alice horse sandbox stopped: nothing open for 0 minutes');
  });

  it("keeps a failed build's Gradle reason and a crashed sim's exception", () => {
    const gradle = [
      'FAILURE: Build failed with an exception.',
      '',
      '* What went wrong:',
      "Could not determine the dependencies of task ':downloadDepsPreemptively'.",
      '> No cached version of com.ctre.phoenix6:api-cpp:26.70.0-alpha-2 available for offline mode.',
      '',
      '* Try:',
      '> Run with --stacktrace option to get the stack trace.',
    ].join('\n');
    expect(gradleFailure(gradle)).toEqual([
      "Could not determine the dependencies of task ':downloadDepsPreemptively'.",
      '> No cached version of com.ctre.phoenix6:api-cpp:26.70.0-alpha-2 available for offline mode.',
    ]);
    const sim = [
      '********** Robot program startup complete **********',
      'Unhandled exception: java.lang.NullPointerException: Cannot invoke "Arm.stop()" because "arm" is null',
      '\tat first.robot.Robot.teleopInit(Robot.java:40)',
      '\tat org.wpilib.IterativeRobotBase.loopFunc(IterativeRobotBase.java:300)',
      '> Task :run FAILED',
      'FAILURE: Build failed with an exception.',
    ];
    expect(crashLines(sim)).toEqual(sim.slice(1, 4));
    expect(crashLines(['a', 'b'])).toEqual(['a', 'b']);
  });
});
