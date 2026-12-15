/** Field geometry, in meters and radians, with WPILib's axes: x away from the blue wall, y to the left. */
export type Point = { x: number; y: number };
export type Pose = Point & { heading: number };
export const FIELD = { x: 16.54, y: 8.07 };

export const rotate = (p: Point, by: number): Point => ({ x: p.x * Math.cos(by) - p.y * Math.sin(by), y: p.x * Math.sin(by) + p.y * Math.cos(by) });
export const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
export const length = (p: Point): number => Math.hypot(p.x, p.y);
/** The same angle between -π and π. */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** The same place seen from the other alliance: the field turned half way around. */
export const flip = (p: Pose): Pose => ({ x: FIELD.x - p.x, y: FIELD.y - p.y, heading: wrap(p.heading + Math.PI) });
export const inField = (p: Point, margin = 0.45): Point => ({ x: Math.max(margin, Math.min(FIELD.x - margin, p.x)), y: Math.max(margin, Math.min(FIELD.y - margin, p.y)) });

/** A smooth curve through some points, sampled evenly by distance. */
export function curve(points: Point[], samples = 120): Point[] {
  const fine: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      const mix = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      fine.push({ x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y) });
    }
  }
  fine.push(points.at(-1)!);
  const far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + length(minus(fine[i], fine[i - 1])));
  const total = far.at(-1)!;
  let i = 0;
  return Array.from({ length: samples + 1 }, (_, n) => {
    const want = (total * n) / samples;
    while (i < fine.length - 2 && far[i + 1] < want) i++;
    const part = (want - far[i]) / (far[i + 1] - far[i] || 1);
    return { x: fine[i].x + (fine[i + 1].x - fine[i].x) * part, y: fine[i].y + (fine[i + 1].y - fine[i].y) * part };
  });
}

export type Track = { real: Pose; guess: Pose; spinning: boolean; seen?: Point }[];

/**
 * A lap with odometry: the guess adds up wheel movement, and early on the wheels roll a bit further than
 * the robot goes (slip), then they grip. Part of the lap is a fast spin, where a camera's picture blurs and its answer is wrong.
 */
export function lap(path: Point[], opts: { slip: number; camera: boolean; trustSpinning: boolean; spins?: [number, number] }): Track {
  const out: Track = [];
  let guess: Point = { ...path[0] };
  const [from, to] = opts.spins ?? [0.45, 0.6];
  for (const [i, p] of path.entries()) {
    const part = i / (path.length - 1);
    const spinning = part >= from && part <= to;
    const next = path[Math.min(i + 1, path.length - 1)];
    const ahead = i < path.length - 1 ? Math.atan2(next.y - p.y, next.x - p.x) : out[i - 1].real.heading;
    const heading = spinning ? ahead + ((part - from) / (to - from)) * Math.PI * 4 : ahead;
    if (i) {
      const moved = minus(p, path[i - 1]);
      const slip = part < 0.4 ? opts.slip : 0;
      guess = { x: guess.x + moved.x * (1 + slip), y: guess.y + moved.y * (1 + slip * 0.6) };
    }
    let seen: Point | undefined;
    if (opts.camera && i % 8 === 4 && (!spinning || opts.trustSpinning)) {
      // Off by a couple of centimeters standing still, by a meter or more in a blur.
      const off = spinning ? 1.6 : 0.03;
      seen = { x: p.x + off * Math.cos(i * 2.4), y: p.y + off * Math.sin(i * 2.4) };
      guess = { x: guess.x + (seen.x - guess.x) * 0.5, y: guess.y + (seen.y - guess.y) * 0.5 };
    }
    out.push({ real: { ...p, heading }, guess: { ...guess, heading }, spinning, seen });
  }
  return out;
}

/**
 * Following a path by the robot's own idea of where it is. The follower steers the *guess* onto the path,
 * so whatever the guess was off by at the start, the real robot ends up off by.
 */
export function follow(path: Point[], start: Point, believed: Point, pull = 0.06): Point[] {
  const off = minus(start, believed);
  const gap = minus(believed, path[0]);
  return path.map((p, i) => {
    const left = Math.exp(-pull * i);
    return inField({ x: p.x + gap.x * left + off.x, y: p.y + gap.y * left + off.y }, 0.3);
  });
}
