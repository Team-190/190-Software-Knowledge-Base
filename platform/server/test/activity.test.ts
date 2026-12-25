import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ActivityStore } from '../src/activity.js';

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'frc190-activity-'));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('activity store', () => {
  it('keeps one events file per student, pages newest first, and filters', async () => {
    let n = 0;
    const store = new ActivityStore(tmp, { now: () => new Date(Date.UTC(2026, 11, 20, 18, 0, n++)) });
    store.record('Alice', { src: 'server', type: 'build', project: 'horse', data: { ok: false } });
    store.record('alice', { src: 'ide', type: 'click', project: 'horse', lesson: '01-robot-mode', data: { label: 'Lesson' } });
    store.record('alice', { src: 'server', type: 'build', project: 'xrp', data: { ok: true } });
    store.record('bob', { src: 'editor', type: 'edit', project: 'horse' });
    await store.flush();
    expect(await store.logins()).toEqual(['alice', 'bob']);
    const all = await store.all('alice');
    expect(all.map((e) => e.type)).toEqual(['build', 'click', 'build']);
    expect(all[1]).toEqual({ t: '2026-12-20T18:00:01.000Z', src: 'ide', type: 'click', project: 'horse', lesson: '01-robot-mode', data: { label: 'Lesson' } });
    expect((await store.page('alice', { types: ['build'] })).map((e) => e.project)).toEqual(['xrp', 'horse']);
    expect((await store.page('alice', { project: 'horse', limit: 1 })).map((e) => e.type)).toEqual(['click']);
    expect((await store.page('alice', { before: '2026-12-20T18:00:01.000Z' })).map((e) => e.type)).toEqual(['build']);
    expect((await store.page('alice', { sources: ['ide'] })).length).toBe(1);
  });

  it('reads events in time order even when a batch arrived late', async () => {
    const store = new ActivityStore(tmp);
    store.record('alice', { src: 'server', type: 'build', t: '2026-12-20T18:00:05.000Z' });
    store.record('alice', { src: 'ide', type: 'click', t: '2026-12-20T18:00:01.000Z' });
    store.record('alice', { src: 'ide', type: 'quiz', t: '2026-12-20T18:00:01.000Z' });
    expect((await store.all('alice')).map((e) => e.type)).toEqual(['click', 'quiz', 'build']);
  });

  it('refuses names that could leave its folder', async () => {
    const errors: unknown[] = [];
    const store = new ActivityStore(tmp, { onError: (e) => errors.push(e) });
    store.record('../x', { src: 'server', type: 'build' });
    expect(store.snapshot('alice', '../x', 'a.java', 'x')).toBe(false);
    await store.flush();
    expect(errors.length).toBe(2);
    await expect(store.all('../x')).rejects.toThrow();
  });

  it('tells subscribers about each event as it is recorded', () => {
    const store = new ActivityStore(tmp);
    const seen: string[] = [];
    const off = store.subscribe((login, e) => seen.push(`${login}:${e.type}`));
    store.record('Alice', { src: 'ide', type: 'click' });
    off();
    store.record('alice', { src: 'ide', type: 'quiz' });
    expect(seen).toEqual(['alice:click']);
  });

  it('starts a new file past the cap and reads across both', async () => {
    const store = new ActivityStore(tmp, { maxBytes: 400 });
    for (let i = 0; i < 20; i++) store.record('alice', { src: 'ide', type: 'click', data: { i } });
    await store.flush();
    expect(fs.existsSync(path.join(tmp, 'events', 'alice.jsonl.1'))).toBe(true);
    const all = await store.all('alice');
    expect(all.at(-1)?.data).toEqual({ i: 19 });
    expect(all.length).toBeGreaterThan(5);
  });

  it('stores file snapshots only when the file changed, and replays one file', async () => {
    let n = 0;
    const store = new ActivityStore(tmp, { now: () => new Date(Date.UTC(2026, 11, 20, 18, 0, n++)) });
    expect(store.snapshot('alice', 'horse', 'src/A.java', 'a')).toBe(true);
    expect(store.snapshot('alice', 'horse', 'src/A.java', 'a')).toBe(false);
    expect(store.snapshot('alice', 'horse', 'src/A.java', 'ab')).toBe(true);
    expect(store.snapshot('alice', 'horse', 'src/B.java', 'b')).toBe(true);
    expect(store.snapshot('alice', 'horse', 'src/Big.java', 'x'.repeat(300 * 1024))).toBe(false);
    await store.flush();
    expect(await store.snapshotProjects('alice')).toEqual(['horse']);
    expect(await store.snapshotFiles('alice', 'horse')).toEqual([
      { path: 'src/B.java', count: 1, first: '2026-12-20T18:00:02.000Z', last: '2026-12-20T18:00:02.000Z' },
      { path: 'src/A.java', count: 2, first: '2026-12-20T18:00:00.000Z', last: '2026-12-20T18:00:01.000Z' },
    ]);
    expect((await store.snapshotHistory('alice', 'horse', 'src/A.java')).map((s) => s.content)).toEqual(['a', 'ab']);
  });

  it('drops events and snapshots past the retention period', async () => {
    let now = new Date('2026-01-01T00:00:00Z');
    const store = new ActivityStore(tmp, { retentionDays: 30, now: () => now });
    store.record('alice', { src: 'ide', type: 'click' });
    store.snapshot('alice', 'horse', 'A.java', 'old');
    now = new Date('2026-03-01T00:00:00Z');
    store.record('alice', { src: 'ide', type: 'quiz' });
    store.record('bob', { src: 'ide', type: 'click', t: '2026-01-02T00:00:00.000Z' });
    await store.flush();
    await store.prune();
    expect((await store.all('alice')).map((e) => e.type)).toEqual(['quiz']);
    expect(await store.all('bob')).toEqual([]);
    expect(await store.snapshotFiles('alice', 'horse')).toEqual([]);
  });

  it('exports everything about one student as JSON, and deletes only them', async () => {
    const store = new ActivityStore(tmp, { maxBytes: 300 });
    for (const type of ['build', 'check', 'edit', 'sim-start']) store.record('alice', { src: 'server', type, project: 'horse' });
    store.record('bob', { src: 'server', type: 'build', project: 'horse' });
    store.snapshot('alice', 'horse', 'Robot.java', 'class Robot { /* é ✓ */ }');
    store.snapshot('bob', 'horse', 'Robot.java', 'secret-of-bob');
    await store.flush();
    expect(fs.existsSync(path.join(tmp, 'events', 'alice.jsonl.1'))).toBe(true); // rolled over: both halves count

    let text = '';
    for await (const part of store.exportJson('alice', { log: ['line'] })) text += part;
    const out = JSON.parse(text);
    expect(out).toMatchObject({ login: 'alice', log: ['line'], snapshots: { horse: [{ path: 'Robot.java', content: 'class Robot { /* é ✓ */ }' }] } });
    expect(out.events).toHaveLength(4);
    expect(text).not.toContain('bob');

    await store.remove('Alice');
    expect(await store.logins()).toEqual(['bob']);
    expect(await store.all('alice')).toEqual([]);
    expect(await store.snapshotProjects('alice')).toEqual([]);
    expect(await store.snapshotHistory('bob', 'horse', 'Robot.java')).toHaveLength(1);
    // The same file again is stored again: nothing remembers the deleted copy.
    expect(store.snapshot('alice', 'horse', 'Robot.java', 'class Robot { /* é ✓ */ }')).toBe(true);
    await store.flush();
  });
});
