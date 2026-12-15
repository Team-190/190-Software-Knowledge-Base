import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curve, flip, follow, lap, length, minus, wrap } from './field.ts';
import { delay, runLoops } from './loop.ts';
import { profileStep, simulate } from './plant.ts';
import { deadband, lookup } from './tables.ts';

const near = (a: number, b: number, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
const plant = { kS: 0.4, kV: 0.05, kA: 0.02 };
const hold = { plant, seconds: 4, goal: () => 100, of: 'velocity' as const };

test('a motor settles where volts balance friction and speed', () => {
  const end = (gains: object) => simulate({ ...hold, gains }).at(-1)!.value;
  near(end({ kS: 0.4, kV: 0.05 }), 100, 0.1);
  near(end({ kV: 0.05 }), 92, 0.1);
  // Only kP: kP * (goal - v) = kS + kV * v
  near(end({ kP: 0.05 }), (0.05 * 100 - 0.4) / 0.1, 0.1);
  assert.equal(end({ kV: 0.003 }), 0, 'too few volts to beat friction');
});

test('volts stop at the battery, and a jam slows the motor', () => {
  const run = simulate({ ...hold, gains: { kS: 0.4, kV: 0.05 }, goal: () => 400 });
  assert.equal(Math.max(...run.map((s) => s.volts)), 12);
  near(run.at(-1)!.value, 232, 0.5);
  const jam = simulate({ ...hold, gains: { kS: 0.4, kV: 0.05 }, loads: [{ from: 2, to: 4, volts: 1 }] });
  near(jam.at(-1)!.value, 80, 0.5);
});

test('a profile takes as long as the math says', () => {
  // 3 m at 2 m/s and 4 m/s²: half a second each way to speed and back, one second in between.
  let s = { p: 0, v: 0 };
  let loops = 0;
  while (Math.abs(s.p - 3) > 1e-6 && loops < 500) {
    s = profileStep(s, 3, { velocity: 2, acceleration: 4 }, 0.02);
    assert.ok(s.v <= 2 + 1e-9);
    loops++;
  }
  near(loops * 0.02, 2, 0.021);
  s = { p: 3, v: 0 };
  for (let i = 0; i < 200; i++) s = profileStep(s, -1, { velocity: 2, acceleration: 4 }, 0.02);
  near(s.p, -1, 1e-6);
});

test('geometry', () => {
  near(wrap((190 * Math.PI) / 180), (-170 * Math.PI) / 180, 1e-9);
  const there = flip({ x: 1, y: 2, heading: 0 });
  near(there.x, 15.54);
  near(there.y, 6.07);
  near(flip(there).x, 1);
  const c = curve([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }]);
  const steps = c.slice(1).map((p, i) => length(minus(p, c[i])));
  near(Math.max(...steps), Math.min(...steps), 0.02);
});

test('odometry drifts, a camera pulls it back, and blurry pictures push it off', () => {
  const path = curve([{ x: 2, y: 2 }, { x: 8, y: 6 }, { x: 14, y: 2 }]);
  const off = (o: object) => lap(path, { slip: 0.08, camera: false, trustSpinning: false, ...o }).map((s) => length(minus(s.real, s.guess)));
  const alone = off({});
  assert.ok(alone.at(-1)! > 0.3);
  near(alone.at(-1)!, alone[70], 1e-6); // grips again, but never gets it back
  assert.ok(off({ camera: true }).at(-1)! < 0.15);
  assert.ok(Math.max(...off({ camera: true, trustSpinning: true })) > 2 * Math.max(...off({ camera: true })));
});

test('a wrong starting pose becomes a wrong finish', () => {
  const path = curve([{ x: 4, y: 2 }, { x: 6, y: 4 }]);
  near(length(minus(follow(path, path[0], path[0]).at(-1)!, path.at(-1)!)), 0);
  near(length(minus(follow(path, path[0], { x: 3, y: 2 }).at(-1)!, path.at(-1)!)), 1, 0.01);
});

test('tables and deadbands', () => {
  assert.equal(deadband(0.08, 0.1), 0);
  near(deadband(1, 0.1), 1, 1e-9);
  near(deadband(-0.55, 0.1), -0.5, 1e-9);
  const t: [number, number][] = [[2, 10], [1, 0], [4, 30]];
  assert.deepEqual([0, 1, 1.5, 3, 9].map((k) => lookup(t, k)), [0, 0, 5, 20, 30]);
});

test('jobs in the wrong order act on old values', () => {
  const jobs = [
    { name: 'sensors', writes: ['angle'] },
    { name: 'pose', reads: ['angle'], writes: ['pose'] },
    { name: 'commands', reads: ['pose'] },
  ];
  assert.equal(delay(jobs), 0);
  assert.equal(delay([jobs[1], jobs[0], jobs[2]]), 1);
  assert.equal(delay([...jobs].reverse()), 2);
  assert.deepEqual(runLoops([jobs[1], jobs[0]], 2)[1][0].stale, ['angle']);
});
