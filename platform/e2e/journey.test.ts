import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type BrowserContext, type FrameLocator, type Page } from 'playwright-core';

/**
 * One student's whole journey in a real browser, against the real server and the built site: sign
 * in, open Horse's first lesson, fail its check, write the code in VS Code, pass, simulate. Then a
 * mentor sees all of it. GitHub is the dev-mode fake and Gradle runs on this machine (platform/README.md
 * § Local development). Run ./setup.sh first. The steps build on each other, so the first failure
 * fails the rest.
 */
const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '../..');
const CACHE = path.join(HERE, '.cache');
const RUN = path.join(CACHE, 'run');
const LOGS = path.join(CACHE, 'logs');
const SITE = 'http://localhost:13000';
const API = 'http://localhost:18787'; // built into the site by setup.sh

const LESSON = '01-robot-mode';
const FILE = 'src/main/java/first/robot/Constants.java';
/** The finished lesson: from the private submodule's snapshots, so the answer isn't in this public repo. */
const SOLUTION = path.join(ROOT, 'training/templates/.generated/horse/final', FILE);

const children: ChildProcess[] = [];
let browser: Browser;
let student: BrowserContext;
let page: Page;
let failed = false;

function start(name: string, cwd: string, cmd: string, args: string[], env: Record<string, string> = {}): void {
  const log = fs.openSync(path.join(LOGS, `${name}.log`), 'w');
  children.push(spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', log, log], detached: true }));
}

async function until(what: string, ms: number, ok: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + ms;
  for (;;) {
    if (await ok().catch(() => false)) return;
    if (Date.now() > deadline) throw new Error(`timed out after ${ms / 1000} s waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

/** A step of the journey: a screenshot when it fails, and later steps don't run on a broken one. */
function step(name: string, timeout: number, fn: () => Promise<void>): void {
  test(name, { timeout }, async () => {
    assert.ok(!failed, 'an earlier step failed');
    try {
      await fn();
    } catch (err) {
      failed = true;
      // The student's log has what Gradle said about a failed build.
      const log = path.join(RUN, 'workspaces/.logs/students/student.log');
      if (fs.existsSync(log)) fs.copyFileSync(log, path.join(LOGS, 'student.log'));
      for (const [i, p] of (browser?.contexts() ?? []).flatMap((c) => c.pages()).entries()) {
        await p.screenshot({ path: path.join(LOGS, `failed-${i}.png`) }).catch(() => undefined);
      }
      throw err;
    }
  });
}

const lessonPane = (): FrameLocator => page.frameLocator('iframe[title="Lesson"]');
/** Waits for a lesson check to end as expected. Code that didn't build at all fails here at once. */
async function checkSays(expected: RegExp): Promise<void> {
  const broken = lessonPane().getByText("Your code didn't compile");
  await lessonPane().getByText(expected).or(broken).first().waitFor({ timeout: 300_000 });
  assert.equal(await broken.count(), 0, 'the project did not build: see student.log');
}
const vscode = (): FrameLocator => page.frameLocator('iframe[title="VS Code"]');
const api = async <T>(ctx: BrowserContext, url: string): Promise<T> => {
  const r = await ctx.request.get(`${API}${url}`);
  assert.ok(r.ok(), `${url}: ${r.status()}`);
  return (await r.json()) as T;
};

before(async () => {
  for (const need of ['site/index.html', 'code-server/bin/code-server', 'extensions']) {
    assert.ok(fs.existsSync(path.join(CACHE, need)), `platform/e2e/.cache/${need} is missing: run platform/e2e/setup.sh`);
  }
  fs.rmSync(RUN, { recursive: true, force: true });
  fs.mkdirSync(RUN, { recursive: true });
  fs.mkdirSync(LOGS, { recursive: true });
  start('server', path.join(ROOT, 'platform/server'), 'npx', ['tsx', 'src/index.ts'], {
    DEV_MODE: '1',
    RUNNER_MODE: 'local',
    PORT: '18787',
    API_ORIGIN: API,
    SITE_ORIGIN: SITE,
    STATE_DIR: path.join(RUN, 'state'),
    WORKSPACES_DIR: path.join(RUN, 'workspaces'),
    LOCAL_CODE_SERVER: path.join(CACHE, 'code-server/bin/code-server'),
    LOCAL_CODE_SERVER_EXTENSIONS: path.join(CACHE, 'extensions'),
  });
  start('site', ROOT, 'npx', ['docusaurus', 'serve', '--dir', path.join(CACHE, 'site'), '--port', '13000', '--no-open']);
  await until('the training server', 60_000, async () => (await fetch(`${API}/healthz`)).ok);
  await until('the site', 60_000, async () => (await fetch(SITE)).ok);
  const chrome = process.env.CHROME_PATH ?? execFileSync('which', ['google-chrome'], { encoding: 'utf8' }).trim();
  browser = await chromium.launch({ executablePath: chrome });
  student = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  page = await student.newPage();
}, { timeout: 180_000 });

after(async () => {
  await browser?.close().catch(() => undefined);
  // SIGTERM lets the server save workspaces and stop its sandboxes; then whatever is left goes.
  for (const c of children) if (c.exitCode === null) try { process.kill(-c.pid!, 'SIGTERM'); } catch { /* gone */ }
  await Promise.all(children.map((c) => (c.exitCode !== null ? undefined : Promise.race([new Promise((r) => c.once('exit', r)), new Promise((r) => setTimeout(r, 15_000))]))));
  for (const c of children) if (c.exitCode === null) try { process.kill(-c.pid!, 'SIGKILL'); } catch { /* gone */ }
  // VS Code's Java language server runs in a group of its own and outlives it. Only this test's copy has this path.
  spawnSync('pkill', ['-f', `^${path.join(import.meta.dirname, '.cache/extensions')}/`]);
}, { timeout: 60_000 });

step('a student signs in and the lesson opens beside VS Code', 300_000, async () => {
  await page.goto(`${SITE}/ide?course=horse&lesson=${LESSON}&file=${encodeURIComponent(FILE)}`);
  await page.locator(`a[href^="${API}/auth/login"]`).click();
  // While VS Code starts: what is loading, and last on the page, that activity is tracked.
  await page.getByText('Starting VS Code for').waitFor({ timeout: 30_000 });
  await page.getByText('This IDE tracks some of your activity').waitFor({ timeout: 5_000 });
  await lessonPane().getByRole('heading', { level: 1, name: 'Which robot is this?' }).waitFor({ timeout: 120_000 });
  await vscode().locator('.tab.active', { hasText: 'Constants.java' }).waitFor({ timeout: 60_000 });
  await page.getByRole('button', { name: 'No thanks' }).click(); // the tour offer
});

step('the unfinished lesson fails its check, and says why', 320_000, async () => {
  await lessonPane().getByRole('button', { name: 'Check my lesson' }).click();
  await checkSays(/\d+ of \d+ checks don't pass yet\./);
  assert.ok((await lessonPane().getByLabel("doesn't pass").count()) > 0);
});

step('code typed in VS Code is saved, and the check passes', 420_000, async () => {
  const solution = fs.readFileSync(SOLUTION, 'utf8');
  await vscode().locator('.monaco-editor .view-lines').first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(solution);
  const squash = (s: string) => s.replace(/\s+/g, '');
  await until('VS Code to save the file', 30_000, async () => {
    const { content } = await api<{ content: string }>(student, `/api/workspaces/horse/file?path=${encodeURIComponent(FILE)}`);
    return squash(content) === squash(solution);
  });
  await lessonPane().getByRole('button', { name: 'Check my lesson' }).click();
  await checkSays(/All \d+ checks pass\./);
  const { passed } = await api<{ passed: string[] }>(student, '/api/workspaces/horse/progress');
  assert.deepEqual(passed, [LESSON]);
});

step('the robot simulates, and enables from the Driver Station', 420_000, async () => {
  const ds = page.getByRole('region', { name: 'Driver Station' });
  await ds.getByRole('button', { name: /Simulate/ }).click();
  await ds.getByText('Disabled', { exact: true }).waitFor({ timeout: 400_000 });
  await ds.getByRole('button', { name: 'Enable', exact: true }).click();
  await ds.getByText('Enabled', { exact: true }).waitFor({ timeout: 30_000 });
  await ds.getByRole('button', { name: /Stop/ }).click();
  await ds.getByText('Not simulating').waitFor({ timeout: 60_000 });
});

step('a mentor sees what the student did, and the student cannot open that page', 120_000, async () => {
  assert.equal((await student.request.get(`${API}/api/mentor/overview`)).status(), 403);
  const mentor = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const p = await mentor.newPage();
  await p.goto(`${API}/auth/dev-login?login=mentor-e2e&returnTo=/mentor`);
  const row = p.getByRole('row').filter({ has: p.getByRole('button', { name: 'student', exact: true }) });
  await row.getByText('Horse').first().waitFor({ timeout: 30_000 });
  await row.getByText('1 of 2', { exact: true }).waitFor({ timeout: 30_000 }); // checks: one failed, one passed
  await row.getByRole('button', { name: 'student', exact: true }).click();
  await p.getByRole('heading', { level: 2, name: /student/ }).waitFor();
  const { events } = await api<{ events: { type: string }[] }>(mentor, '/api/mentor/students/student/events');
  assert.ok(events.some((e) => e.type === 'sim-start'), `no simulation in the timeline: ${[...new Set(events.map((e) => e.type))].join(', ')}`);

  // Their recorded data: a download has it all; deleting needs their name, and leaves nothing behind.
  await p.getByText('Recorded data', { exact: true }).click();
  const link = await p.getByRole('link', { name: 'Download everything recorded' }).getAttribute('href');
  const copy = (await (await mentor.request.get(link!)).json()) as { login: string; events: unknown[] };
  assert.equal(copy.login, 'student');
  assert.ok(copy.events.length >= events.length);
  const remove = p.getByRole('button', { name: 'Delete recorded activity' });
  assert.ok(await remove.isDisabled());
  await page.close(); // the student leaves, so nothing new is recorded
  await p.getByLabel(/To delete it for good/).fill('student');
  await remove.click();
  await p.getByText('Deleted.', { exact: true }).waitFor({ timeout: 30_000 });
  const left = await api<{ events: { type: string }[] }>(mentor, '/api/mentor/students/student/events');
  assert.ok(!left.events.some((e) => ['check', 'sim-start', 'signed-in'].includes(e.type)));
});
