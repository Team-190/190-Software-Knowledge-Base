import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StudentLogs } from '../src/student-log.js';

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'frc190-studentlog-'));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

const at = new Date('2026-12-20T18:00:00.000Z');

describe('student logs', () => {
  it('keeps one file per student, an entry per line with its details indented under it', async () => {
    const logs = new StudentLogs(tmp, undefined, () => at);
    logs.write('Alice', 'horse', 'build failed (3 s): 2 errors', ['src/A.java:1: x', 'multi\nline']);
    logs.write('alice', undefined, 'signed out');
    logs.write('bob', 'xrp', 'opened the project');
    expect(await logs.read('ALICE')).toEqual([
      '2026-12-20T18:00:00.000Z [horse] build failed (3 s): 2 errors',
      '  src/A.java:1: x',
      '  multi line',
      '2026-12-20T18:00:00.000Z signed out',
    ]);
    expect(fs.readdirSync(tmp).sort()).toEqual(['alice.log', 'bob.log']);
    expect((await logs.list()).map((s) => s.login).sort()).toEqual(['alice', 'bob']);
    expect(await logs.read('carol')).toEqual([]);
  });

  it('starts a new file past the cap, keeping one older file, and reads across both', async () => {
    const logs = new StudentLogs(tmp, 200, () => at);
    for (let i = 0; i < 10; i++) logs.write('alice', 'horse', `entry ${i}`);
    await logs.flush();
    expect(fs.existsSync(path.join(tmp, 'alice.log.1'))).toBe(true);
    expect(fs.statSync(path.join(tmp, 'alice.log')).size).toBeLessThanOrEqual(200);
    const lines = await logs.read('alice');
    expect(lines.at(-1)).toContain('entry 9');
    expect(lines.length).toBeGreaterThan(4);
    expect(await logs.read('alice', 2)).toEqual([`${at.toISOString()} [horse] entry 8`, `${at.toISOString()} [horse] entry 9`]);
  });

  it("refuses anything that isn't a GitHub login as a file name", async () => {
    const errors: unknown[] = [];
    const logs = new StudentLogs(tmp, undefined, undefined, (e) => errors.push(e));
    logs.write('../evil', 'horse', 'x');
    expect(errors).toHaveLength(1);
    await expect(logs.read('../evil')).rejects.toThrow('not a GitHub login');
    expect(fs.readdirSync(tmp)).toEqual([]);
  });
});
