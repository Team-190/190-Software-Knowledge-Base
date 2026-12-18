import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curve, follow, length, minus, wrap } from './field.ts';
import { planMotion, profileStep, simulate } from './plant.ts';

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
  const c = curve([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }]);
  const steps = c.slice(1).map((p, i) => length(minus(p, c[i])));
  near(Math.max(...steps), Math.min(...steps), 0.02);
});

test('a wrong starting pose becomes a wrong finish', () => {
  const path = curve([{ x: 4, y: 2 }, { x: 6, y: 4 }]);
  near(length(minus(follow(path, path[0], path[0]).at(-1)!, path.at(-1)!)), 0);
  near(length(minus(follow(path, path[0], { x: 3, y: 2 }).at(-1)!, path.at(-1)!)), 1, 0.01);
});

test('a tuned slide follows its plan, kG shoves a flat one, and hard stops hold', () => {
  const base = { plant: { kS: 0.5, kV: 8, kA: 0.3 }, seconds: 3.8, of: 'position' as const, goal: (t: number) => (t >= 0.3 && t < 2.6 ? 0.3 : 0), profile: { velocity: 0.5, acceleration: 3 }, stops: [0, 0.3] as [number, number] };
  const tuned = simulate({ ...base, gains: { kS: 0.5, kV: 8, kA: 0.3 } });
  assert.ok(Math.max(...tuned.map((x) => Math.abs(x.goal - x.value))) < 0.01);
  const shoved = simulate({ ...base, gains: { kS: 0.5, kV: 8, kA: 0.3, kG: 1 } });
  assert.ok(shoved.at(-1)!.value > 0.05);
  const hard = simulate({ ...base, gains: { kS: 12 } });
  assert.ok(hard.every((x) => x.value >= 0 && x.value <= 0.3));
});

test('a jerk-limited plan keeps every limit and ends on its goal, even if the goal moves on the way', () => {
  const cases = [[0.3, 0.5, 3, 20], [0.3, 3, 20, 100], [0.01, 2, 5, 30], [5, 1, 1, 0.5], [0.3, 0.1, 20, 500]];
  for (const [far, velocity, acceleration, jerk] of cases) {
    for (const turn of [99, 0.15, 0.6]) {
      const run = simulate({ plant: { kS: 0, kV: 1, kA: 0.1 }, gains: {}, seconds: 40, of: 'position', goal: (t) => (t < turn ? far : far / 3), profile: { velocity, acceleration, jerk } });
      const a = run.slice(1).map((x, i) => (x.planned - run[i].planned) / 0.02);
      const j = a.slice(1).map((x, i) => (x - a[i]) / 0.02);
      const most = (all: number[]) => Math.max(...all.map(Math.abs));
      assert.ok(most(run.map((x) => x.planned)) <= velocity * 1.0001, `speed ${far} ${turn}`);
      assert.ok(most(a) <= acceleration * 1.0001, `acceleration ${far} ${turn}`);
      assert.ok(most(j) <= jerk * 1.001, `jerk ${far} ${turn}: ${most(j)}`);
      assert.ok(Math.abs(run.at(-1)!.goal - (turn < 90 ? far / 3 : far)) < 1e-9);
      // The plan's position and speed agree, with no jumps.
      for (let i = 1; i < run.length; i++) assert.ok(Math.abs(run[i].goal - run[i - 1].goal - (0.02 * (run[i].planned + run[i - 1].planned)) / 2) < (jerk * 0.02 ** 3) / 4 + 1e-9);
    }
  }
});

test('planned jerk is full one way, zero, or full the other way, with no slope between', () => {
  const plan = planMotion((t) => (t >= 0.3 && t < 3 ? 0.3 : 0), { velocity: 0.5, acceleration: 3, jerk: 60 }, 4.5);
  const odd = plan.filter((x) => ![-60, 0, 60].some((j) => Math.abs(x.jerk - j) < 0.01));
  // Two moves of seven pieces: at most one in-between millisecond per edge.
  assert.ok(odd.length <= 16, `${odd.length}`);
  assert.ok(plan.filter((x) => Math.abs(x.jerk) > 59).length > 300);
  assert.ok(Math.max(...plan.map((x) => Math.abs(x.acceleration))) <= 3.0001);
});

test('a speed ramps to its goal inside its limits, straight or as an S', () => {
  for (const jerk of [undefined, 400]) {
    const run = simulate({ plant: { kS: 0, kV: 0.03, kA: 0.02 }, gains: { kV: 0.03, kA: 0.02 }, seconds: 4, of: 'velocity', goal: (t) => (t < 2.5 ? 150 : 60), profile: { velocity: 0, acceleration: 200, jerk } });
    const at = (t: number) => run[Math.round(t / 0.02)];
    assert.ok(Math.abs(at(2.4).goal - 150) < 0.01 && Math.abs(run.at(-1)!.goal - 60) < 0.01);
    for (let i = 1; i < run.length; i++) assert.ok(Math.abs(run[i].goal - run[i - 1].goal) <= 200 * 0.02 * 1.001);
    assert.ok(Math.max(...run.map((x) => Math.abs(x.goal - x.value))) < 5);
  }
});

test('sticking friction: a small push holds still, and a big one gets it moving', () => {
  const run = (kS: number) => simulate({ plant: { kS: 0.4, stick: 0.6, kV: 8, kA: 1 }, gains: { kS }, seconds: 2, of: 'velocity', goal: () => 1 }).at(-1)!.value;
  assert.equal(run(0.5), 0);
  assert.ok(run(0.7) > 0.03);
});
