import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { splitAuth, Workspace } from '../src/workspace.js';

const ROBOT = 'src/main/java/first/robot/Robot.java';
const author = { name: 'Alice Student', email: '1+alice@users.noreply.github.com' };

let tmp: string;
let remote: string;

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@t' },
  }).trim();
}

/** Simulates the student's laptop: clone, edit, commit, push. */
function pushFromLaptop(file: string, content: string): void {
  const laptop = fs.mkdtempSync(path.join(tmp, 'laptop-'));
  git(tmp, 'clone', '--quiet', remote, laptop);
  fs.mkdirSync(path.dirname(path.join(laptop, file)), { recursive: true });
  fs.writeFileSync(path.join(laptop, file), content);
  git(laptop, 'add', '-A');
  git(laptop, 'commit', '--quiet', '-m', 'from laptop');
  git(laptop, 'push', '--quiet', 'origin', 'main');
}

function remoteFile(ref: string, file: string): string {
  return git(remote, 'show', `${ref}:${file}`);
}

function makeWorkspace(): Workspace {
  return new Workspace({
    root: path.join(tmp, 'ws', 'alice', 'xrp'),
    remoteUrl: async () => remote,
    author,
    autosaveMs: 60_000,
  });
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-test-'));
  remote = path.join(tmp, 'remote.git');
  git(tmp, 'init', '--quiet', '--bare', '--initial-branch=main', remote);
  const seed = path.join(tmp, 'seed');
  git(tmp, 'clone', '--quiet', remote, seed);
  fs.mkdirSync(path.join(seed, 'src/main/java/first/robot'), { recursive: true });
  fs.writeFileSync(path.join(seed, ROBOT), 'line1\nline2\nline3\n');
  fs.writeFileSync(path.join(seed, 'build.gradle'), '// toolchain\n');
  git(seed, 'add', '-A');
  git(seed, 'commit', '--quiet', '-m', 'template');
  git(seed, 'push', '--quiet', 'origin', 'HEAD:main');
});

afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('Workspace', () => {
  it('clones, autosaves, and pushes commits authored by the student', async () => {
    const ws = makeWorkspace();
    await ws.open();
    await ws.writeFile(ROBOT, 'edited in browser\n');
    const result = await ws.commit();
    ws.dispose();
    expect(result).toMatchObject({ status: 'ok', committed: true });
    expect(remoteFile('main', ROBOT)).toBe('edited in browser');
    expect(git(remote, 'log', '-1', '--format=%an <%ae>|%s', 'main')).toBe(
      'Alice Student <1+alice@users.noreply.github.com>|Autosave: Robot.java',
    );
  });

  it('uses a checkpoint message when given', async () => {
    const ws = makeWorkspace();
    await ws.open();
    await ws.writeFile(ROBOT, 'x\n');
    await ws.commit('Lesson 5: both motors drive');
    ws.dispose();
    expect(git(remote, 'log', '-1', '--format=%s', 'main')).toBe('Lesson 5: both motors drive');
  });

  it('refuses to write outside src/', async () => {
    const ws = makeWorkspace();
    await ws.open();
    await expect(ws.writeFile('build.gradle', 'hacked')).rejects.toThrow(/not allowed/);
    ws.dispose();
  });

  it('pulls commits pushed from the laptop', async () => {
    const ws = makeWorkspace();
    await ws.open();
    pushFromLaptop(ROBOT, 'from laptop\n');
    expect(await ws.sync()).toEqual({ status: 'ok', pulled: true });
    expect(await ws.readFile(ROBOT)).toBe('from laptop\n');
    ws.dispose();
  });

  it('keeps unsaved browser edits when the laptop changed a different file', async () => {
    const ws = makeWorkspace();
    await ws.open();
    await ws.writeFile(ROBOT, 'browser edit\n');
    pushFromLaptop('src/main/java/first/robot/Constants.java', 'constants\n');
    await ws.sync();
    expect(await ws.readFile(ROBOT)).toBe('browser edit\n');
    expect(await ws.readFile('src/main/java/first/robot/Constants.java')).toBe('constants\n');
    ws.dispose();
  });

  it('parks conflicting browser commits on a web-autosave branch instead of losing them', async () => {
    const ws = makeWorkspace();
    await ws.open();
    pushFromLaptop(ROBOT, 'laptop version\n');
    await ws.writeFile(ROBOT, 'browser version\n');
    const result = await ws.commit();
    ws.dispose();

    expect(result.status).toBe('conflict');
    const branch = (result as { branch: string }).branch;
    expect(branch).toMatch(/^web-autosave\//);
    // The browser's work is safe on GitHub...
    expect(remoteFile(branch, ROBOT)).toBe('browser version');
    // ...main is untouched (never force-pushed)...
    expect(remoteFile('main', ROBOT)).toBe('laptop version');
    // ...and the IDE now shows what's on main.
    expect(await ws.readFile(ROBOT)).toBe('laptop version\n');
    expect((await ws.status()).conflictBranch).toBe(branch);
  });

  it('parks conflicting uncommitted edits too', async () => {
    const ws = makeWorkspace();
    await ws.open();
    await ws.writeFile(ROBOT, 'unsaved browser version\n');
    pushFromLaptop(ROBOT, 'laptop version\n');
    const result = await ws.sync();
    ws.dispose();
    expect(result.status).toBe('conflict');
    const branch = (result as { branch: string }).branch;
    expect(remoteFile(branch, ROBOT)).toBe('unsaved browser version');
    expect(await ws.readFile(ROBOT)).toBe('laptop version\n');
  });
});

describe('Workspace on a team repo', () => {
  it('commits to the student branch only, including files outside src/, never build output', async () => {
    git(remote, 'branch', 'students/alice', 'main');
    const ws = new Workspace({
      root: path.join(tmp, 'ws', 'alice', 'team-x'),
      remoteUrl: async () => remote,
      author,
      branch: 'students/alice',
      policy: 'team',
      parkPrefix: 'web-autosave/alice/',
      autosaveMs: 60_000,
    });
    await ws.open();
    await ws.writeFile('README.md', 'notes\n');
    await ws.writeFile(ROBOT, 'mine\n');
    await expect(ws.writeFile('build.gradle', 'x')).rejects.toThrow(/not allowed/);
    // Build output the robot program or language server leaves behind must not be committed.
    fs.mkdirSync(path.join(ws.root, 'bin/main'), { recursive: true });
    fs.writeFileSync(path.join(ws.root, 'bin/main/A.class'), 'x');
    const result = await ws.commit();
    ws.dispose();
    expect(result).toMatchObject({ status: 'ok', committed: true });
    expect(remoteFile('students/alice', 'README.md')).toBe('notes');
    expect(remoteFile('students/alice', ROBOT)).toBe('mine');
    expect(() => remoteFile('students/alice', 'bin/main/A.class')).toThrow();
    expect(remoteFile('main', ROBOT)).toBe('line1\nline2\nline3');
    expect((await ws.tree()).find((e) => e.path === 'build.gradle')).toEqual({ path: 'build.gradle', writable: false });
  });
});

describe('credentials stay out of the working copy', () => {
  it('splits a token URL into a plain URL and a one-command header', () => {
    const { url, config } = splitAuth('https://x-access-token:ghs_secret123@github.com/Team-190/xrp-alice.git');
    expect(url).toBe('https://github.com/Team-190/xrp-alice.git');
    expect(config).toEqual(['-c', `http.extraHeader=Authorization: Basic ${Buffer.from('x-access-token:ghs_secret123').toString('base64')}`]);
    expect(splitAuth('/tmp/remote.git')).toEqual({ url: '/tmp/remote.git', config: [] });
    expect(splitAuth('https://github.com/a/b.git')).toEqual({ url: 'https://github.com/a/b.git', config: [] });
  });

  it('never writes the token into .git/config (students have a terminal)', async () => {
    // A host that can't resolve, mapped to the local bare repo in the clone's own config: no network.
    const plain = 'https://git.invalid/Team-190/xrp-alice.git';
    const root = path.join(tmp, 'ws', 'alice', 'xrp');
    git(tmp, 'clone', '--quiet', remote, root);
    git(root, 'config', `url.${remote}.insteadOf`, plain);
    git(root, 'remote', 'set-url', 'origin', 'https://x-access-token:ghs_secret123@git.invalid/Team-190/xrp-alice.git');
    const ws = new Workspace({
      root,
      remoteUrl: async () => 'https://x-access-token:ghs_secret123@git.invalid/Team-190/xrp-alice.git',
      author,
      autosaveMs: 60_000,
    });
    await ws.open();
    await ws.writeFile(ROBOT, 'edited\n');
    await ws.commit('edit');
    const config = fs.readFileSync(path.join(root, '.git', 'config'), 'utf8');
    expect(config).not.toContain('ghs_secret123'); // an old clone's stored token is removed too
    expect(config).toContain(plain);
    expect(remoteFile('main', ROBOT)).toBe('edited');
    ws.dispose();
  });
});

describe('edits made in VS Code (straight to disk)', () => {
  it('are noticed and autosaved', async () => {
    const ws = new Workspace({ root: path.join(tmp, 'ws', 'alice', 'xrp'), remoteUrl: async () => remote, author, autosaveMs: 50 });
    await ws.open();
    await ws.checkForEdits();
    expect((await ws.status()).dirty).toBe(false);
    fs.writeFileSync(path.join(ws.root, ROBOT), 'typed in VS Code\n');
    await ws.checkForEdits();
    expect((await ws.status()).dirty).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    expect(remoteFile('main', ROBOT)).toBe('typed in VS Code');
    // Not the course's files: build.gradle edits are never committed.
    fs.writeFileSync(path.join(ws.root, 'build.gradle'), '// broken\n');
    await ws.checkForEdits();
    expect((await ws.status()).dirty).toBe(false);
    ws.dispose();
  });
});
