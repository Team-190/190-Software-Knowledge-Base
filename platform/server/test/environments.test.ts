import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPORT_FILE, VERSION_FILE, readResetReport, resetEnvironmentsIfUpdated } from '../src/environments.js';

let tmp: string;
const env = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@t' };
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', env }).trim();

/** A bare "student repo" with xrp/ and horse/ folders, and a working copy of xrp in workspaces/<login>/xrp. */
function setup(login: string) {
  const bare = path.join(tmp, 'github', `student-${login}.git`);
  git(tmp, 'init', '--quiet', '--bare', '--initial-branch=main', bare);
  const seed = path.join(tmp, `seed-${login}`);
  git(tmp, 'clone', '--quiet', bare, seed);
  for (const f of ['xrp', 'horse']) {
    fs.mkdirSync(path.join(seed, f), { recursive: true });
    fs.writeFileSync(path.join(seed, f, 'Robot.java'), `${f}\n`);
  }
  git(seed, 'add', '-A');
  git(seed, 'commit', '--quiet', '-m', 'template');
  git(seed, 'push', '--quiet', 'origin', 'HEAD:main');
  const ws = path.join(tmp, 'workspaces', login, 'xrp');
  fs.mkdirSync(path.dirname(ws), { recursive: true });
  git(tmp, 'clone', '--quiet', bare, ws);
  return { bare, ws };
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'env-test-'));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('environment reset after a server update', () => {
  const workspacesDir = () => path.join(tmp, 'workspaces');
  const opts = (version: string) => ({
    workspacesDir: workspacesDir(),
    version,
    authedUrl: async (repo: string) => path.join(tmp, 'github', `${repo.split('/')[1]}.git`),
    home: (login: string, project: string) => ({ repo: `Team-190/student-${login}`, branch: 'main', folder: project }),
    log: () => {},
  });

  it('rescues unsaved work, removes working copies and VS Code data, and clones again the new way', async () => {
    const alice = setup('alice');
    const bob = setup('bob');
    fs.writeFileSync(path.join(alice.ws, 'xrp', 'Robot.java'), 'unsaved\n');
    fs.mkdirSync(path.join(workspacesDir(), 'alice', '.vscode-data', 'xrp'), { recursive: true });
    fs.mkdirSync(path.join(workspacesDir(), '.logs'), { recursive: true });

    const report = await resetEnvironmentsIfUpdated(opts('v2'));
    expect(report?.removed.sort()).toEqual(['alice/xrp', 'bob/xrp']);
    expect(report?.rescued).toHaveLength(1);
    expect(report?.rescued[0].project).toBe('alice/xrp');
    const branch = report!.rescued[0].branch;
    expect(branch).toMatch(/^rescue\//);
    expect(git(alice.bare, 'show', `${branch}:xrp/Robot.java`)).toBe('unsaved');
    expect(git(bob.bare, 'branch', '--list', 'rescue/*')).toBe('');
    expect(fs.existsSync(path.join(workspacesDir(), 'alice', '.vscode-data'))).toBe(false);
    expect(fs.existsSync(path.join(workspacesDir(), '.logs'))).toBe(true);
    expect(fs.readFileSync(path.join(workspacesDir(), VERSION_FILE), 'utf8').trim()).toBe('v2');

    // Cloned again in the background, as one sparse course folder.
    await vi.waitFor(async () => expect((await readResetReport(workspacesDir()))?.recloned.sort()).toEqual(['alice/xrp', 'bob/xrp']), { timeout: 10_000 });
    expect(fs.readFileSync(path.join(alice.ws, 'xrp', 'Robot.java'), 'utf8')).toBe('xrp\n');
    expect(fs.existsSync(path.join(alice.ws, 'horse'))).toBe(false);

    // Same version next start: nothing happens.
    expect(await resetEnvironmentsIfUpdated(opts('v2'))).toBeUndefined();
  });

  it("keeps a working copy whose unsaved work can't be pushed", async () => {
    const alice = setup('alice');
    git(alice.ws, 'commit', '--quiet', '--allow-empty', '-m', 'unpushed');
    fs.rmSync(alice.bare, { recursive: true, force: true }); // offline, or the repo is gone
    const report = await resetEnvironmentsIfUpdated(opts('v2'));
    expect(report?.kept.map((k) => k.project)).toEqual(['alice/xrp']);
    expect(report?.removed).toEqual([]);
    expect(fs.existsSync(path.join(alice.ws, '.git'))).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(workspacesDir(), REPORT_FILE), 'utf8')).kept).toHaveLength(1);
  });
});
