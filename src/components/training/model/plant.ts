/**
 * A motor spinning something, run by the same control loop a robot uses: the controller decides every
 * 20 ms, the physics moves every 1 ms. Whole runs are worked out at once, so a graph can follow a slider.
 */
export type Plant = {
  /** Volts to overcome friction, volts per rad/s, volts per rad/s². */
  kS: number;
  kV: number;
  kA: number;
  /** Volts to hold it up against gravity. */
  kG?: number;
  /** Volts to get it moving from a stop, when that takes more than keeping it moving (kS). */
  stick?: number;
  /** Seconds for the push to catch up with the controller, as belts stretch and readings arrive late. It's why a strong kP shakes. */
  lag?: number;
};
export type Gains = { kS?: number; kV?: number; kA?: number; kG?: number; kP?: number; kI?: number; kD?: number };
export type Sample = { t: number; goal: number; value: number; velocity: number; volts: number; /** The speed the goal is moving at: a profile's plan. */ planned: number };
/** A planned move's limits. With `jerk`, acceleration ramps too (an S-curve, or 3rd-order profile). */
export type Limits = { velocity: number; acceleration: number; jerk?: number };
/** Extra drag, in volts' worth, while something is jammed or fuel goes through. */
export type Load = { from: number; to: number; volts: number };

const LOOP = 0.02;
const FINE = 0.001;
const clamp = (v: number, by: number) => Math.max(-by, Math.min(by, v));

export type Run = {
  plant: Plant;
  gains: Gains;
  seconds: number;
  goal: (t: number) => number;
  /** What the goal is: a speed, or a place to be. */
  of: 'velocity' | 'position';
  loads?: Load[];
  /** Extra drag that depends on how the run is going, like fuel that waits until the wheel is ready. Asked once a loop. */
  load?: (s: { t: number; goal: number; velocity: number }) => number;
  /** How much of kG applies where it is now (the cosine of an arm's angle); all of it unless given. */
  gravity?: (position: number) => number;
  /** Something outside shoving it, in volts' worth (negative: backward). */
  shove?: (t: number) => number;
  /** The most the controller can ask for: 12 volts unless given. A plant, its gains and this can all be in amps of torque current instead. */
  limit?: number;
  /** Position only: the hard stops at each end. */
  stops?: [number, number];
  /** Added to the controller's output; sees what it would see on a robot. */
  boost?: (s: { t: number; goal: number; velocity: number }) => number;
  /** Plan a smooth move to the goal with these limits instead of chasing it directly. For a speed, that's a ramp: `velocity` isn't used. */
  profile?: Limits;
  /** Position only: when the controller is switched on, and if it starts over from the mechanism then. */
  on?: (t: number) => boolean;
  resets?: boolean;
  /** Moves the mechanism by hand while the controller is off (rad/s). */
  hand?: (t: number) => number;
};

/** One step along a trapezoid profile, as WPILib's TrapezoidProfile does it. */
export function profileStep(now: { p: number; v: number }, goal: number, limits: { velocity: number; acceleration: number }, dt: number): { p: number; v: number } {
  const { velocity: V, acceleration: A } = limits;
  // Flip so the goal is ahead.
  const flip = shouldFlip(now, goal, V, A) ? -1 : 1;
  const p0 = now.p * flip;
  const v0 = Math.min(now.v * flip, V);
  const g = goal * flip;
  const cutBegin = v0 / A;
  const fullDist = (cutBegin * cutBegin * A) / 2 + (g - p0);
  let accelTime = V / A;
  let fullSpeedDist = fullDist - accelTime * accelTime * A;
  if (fullSpeedDist < 0) {
    accelTime = Math.sqrt(Math.max(0, fullDist / A));
    fullSpeedDist = 0;
  }
  const endAccel = accelTime - cutBegin;
  const endFull = endAccel + fullSpeedDist / V;
  const endDecel = endFull + accelTime;
  let p = p0;
  let v = v0;
  if (dt < endAccel) {
    v += dt * A;
    p += (v0 + (dt * A) / 2) * dt;
  } else if (dt < endFull) {
    v = V;
    p += (v0 + (endAccel * A) / 2) * endAccel + V * (dt - endAccel);
  } else if (dt <= endDecel) {
    const left = endDecel - dt;
    v = left * A;
    p = g - (left * left * A) / 2;
  } else {
    v = 0;
    p = g;
  }
  return { p: p * flip, v: v * flip };
}
function shouldFlip(now: { p: number; v: number }, goal: number, V: number, A: number): boolean {
  if (Math.abs(now.v) < 1e-9) return now.p > goal;
  // Where it would stop if it braked now decides which way to go.
  const v = clamp(now.v, V);
  return now.p + (v * Math.abs(v)) / (2 * A) > goal;
}

type Motion = { p: number; v: number; a: number };
/** [seconds, jerk] */
type Piece = [number, number];

/**
 * The pieces of a jerk-limited move, each with a constant jerk. A goal that changes while it's still moving is
 * planned as a smooth stop and then a new move: it keeps every limit, but isn't the fastest way there.
 */
export function planCurve(from: Motion, goal: number, { velocity: V, acceleration: A, jerk: J = Infinity }: Limits): Piece[] {
  const pieces: Piece[] = [];
  let now = from;
  const add = (seconds: number, jerk: number) => {
    if (seconds < 1e-9) return;
    pieces.push([seconds, jerk]);
    now = glide(now, seconds, jerk);
  };
  /** Changes speed by `by`, starting and ending with no acceleration. */
  const change = (by: number) => {
    const way = Math.sign(by);
    const ramp = Math.min(A / J, Math.sqrt(Math.abs(by) / J));
    const hold = Math.max(0, Math.abs(by) / (ramp * J) - ramp);
    add(ramp, way * J);
    add(hold, 0);
    add(ramp, -way * J);
  };
  if (Math.abs(now.a) > 1e-9) add(Math.abs(now.a) / J, -Math.sign(now.a) * J);
  if (Math.abs(now.v) > 1e-9) change(-now.v);
  const left = goal - now.p;
  const D = Math.abs(left);
  if (D < 1e-9) return pieces;
  // The fastest speed that still leaves room to stop: limited by V, or by the distance.
  const took = (v: number) => (v * J < A * A ? 2 * Math.sqrt(v / J) : A / J + v / A);
  let v = V;
  if (v * took(v) > D) {
    v = (-(A * A) / J + Math.sqrt((A * A * A * A) / (J * J) + 4 * A * D)) / 2;
    if (v * J < A * A) v = Math.cbrt((D * D * J) / 4);
  }
  const way = Math.sign(left);
  change(way * v);
  add(Math.max(0, D / v - took(v)), 0);
  change(-way * v);
  return pieces;
}
const glide = ({ p, v, a }: Motion, t: number, j: number): Motion => ({ p: p + v * t + (a * t * t) / 2 + (j * t * t * t) / 6, v: v + a * t + (j * t * t) / 2, a: a + j * t });

/** Follows planCurve() a loop at a time. */
function curve(limits: Limits): { step: (goal: number, dt: number) => Motion; reset: (p: number, v: number) => void } {
  let now: Motion = { p: 0, v: 0, a: 0 };
  let target = 0;
  let pieces: Piece[] = [];
  return {
    reset(p, v) {
      now = { p, v, a: 0 };
      target = NaN;
    },
    step(goal, dt) {
      if (goal !== target) pieces = planCurve(now, (target = goal), limits);
      while (dt > 1e-12 && pieces.length) {
        const [seconds, jerk] = pieces[0];
        const t = Math.min(dt, seconds);
        now = glide(now, t, jerk);
        dt -= t;
        if (t >= seconds - 1e-12) pieces.shift();
        else pieces[0] = [seconds - t, jerk];
      }
      if (!pieces.length) now = { p: goal, v: 0, a: 0 };
      return now;
    },
  };
}

/** One loop of a ramp from one speed to another: a straight line, or with jerk limited, an S. `v` is how fast the speed changes. */
const rampStep = (now: { p: number; v: number }, goal: number, limits: Limits, dt: number) => {
  if (limits.jerk) return profileStep(now, goal, { velocity: limits.acceleration, acceleration: limits.jerk }, dt);
  const p = now.p + clamp(goal - now.p, limits.acceleration * dt);
  return { p, v: (p - now.p) / dt };
};

/** A planned move by itself, every millisecond: fine enough that its jumps draw as jumps. */
export function planMotion(goal: (t: number) => number, limits: Limits, seconds: number, of: Run['of'] = 'position'): { t: number; speed: number; acceleration: number; jerk: number }[] {
  const smooth = limits.jerk ? curve(limits) : undefined;
  const tidy = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
  let plan = { p: goal(0), v: 0 };
  smooth?.reset(plan.p, 0);
  let before = 0;
  return Array.from({ length: Math.round(seconds / FINE) + 1 }, (_, i) => {
    const t = i * FINE;
    const last = plan.v;
    let acceleration: number;
    if (of === 'velocity') {
      plan = rampStep(plan, goal(t), limits, FINE);
      acceleration = plan.v;
    } else if (smooth) {
      const now = smooth.step(goal(t), FINE);
      plan = now;
      acceleration = now.a;
    } else {
      plan = profileStep(plan, goal(t), limits, FINE);
      acceleration = (plan.v - last) / FINE;
    }
    const jerk = (acceleration - before) / FINE;
    before = acceleration;
    return { t, speed: of === 'velocity' ? plan.p : plan.v, acceleration: tidy(acceleration), jerk: tidy(jerk) };
  });
}

export function simulate(run: Run): Sample[] {
  const { plant, gains, seconds, of } = run;
  const { kS = 0, kV = 0, kA = 0, kG = 0, kP = 0, kI = 0, kD = 0 } = gains;
  const out: Sample[] = [];
  let position = 0;
  let velocity = 0;
  let felt = 0;
  let sum = 0;
  let before: number | undefined;
  let plan = { p: 0, v: 0 };
  const smooth = run.profile?.jerk ? curve(run.profile) : undefined;
  let was = true;
  const gravity = run.gravity ?? (() => 1);
  const steps = Math.round(seconds / LOOP);
  for (let i = 0; i <= steps; i++) {
    const t = i * LOOP;
    const asked = run.goal(t);
    const on = run.on ? run.on(t) : true;
    const value = of === 'velocity' ? velocity : position;
    let goal = asked;
    let planned = of === 'velocity' ? asked : 0;
    let volts = 0;
    if (on) {
      if (!was && run.resets) {
        plan = { p: position, v: velocity };
        smooth?.reset(position, velocity);
        sum = 0;
        before = undefined;
      }
      let speed = of === 'velocity' ? asked : 0;
      let speeding = 0;
      if (run.profile && of === 'position') {
        const last = plan.v;
        plan = smooth ? smooth.step(asked, LOOP) : profileStep(plan, asked, run.profile, LOOP);
        speeding = (plan.v - last) / LOOP;
        goal = plan.p;
        speed = plan.v;
      } else if (run.profile) {
        plan = rampStep(plan, asked, run.profile, LOOP);
        goal = speed = plan.p;
        speeding = plan.v;
      }
      planned = speed;
      const error = goal - value;
      sum += error * LOOP;
      const change = before === undefined ? 0 : (error - before) / LOOP;
      before = error;
      volts = kS * Math.sign(speed) + kV * speed + kA * speeding + kG * gravity(position) + kP * error + kI * sum + kD * change;
      volts += run.boost?.({ t, goal, velocity }) ?? 0;
      volts = clamp(volts, run.limit ?? 12);
    }
    was = on;
    out.push({ t, goal, value, velocity, volts, planned });
    const waiting = run.load?.({ t, goal, velocity }) ?? 0;
    const shove = run.shove?.(t) ?? 0;
    const load = (run.loads ?? []).reduce((v, l) => v + (t >= l.from - 1e-9 && t < l.to - 1e-9 ? l.volts : 0), waiting);
    for (let j = 0; j < LOOP / FINE - 1e-6; j++) {
      if (!on && run.hand) {
        velocity = run.hand(t);
      } else {
        felt = plant.lag ? felt + ((volts - felt) * FINE) / plant.lag : volts;
        const push = felt + shove - (plant.kG ?? 0) * gravity(position) - plant.kV * velocity;
        const drag = plant.kS + load;
        // Friction holds a stopped mechanism until the push beats it, and can't turn it around.
        if (Math.abs(velocity) < 1e-6 && Math.abs(push) <= Math.max(drag, (plant.stick ?? 0) + load)) velocity = 0;
        else {
          const way = Math.abs(velocity) < 1e-6 ? Math.sign(push) : Math.sign(velocity);
          const next = velocity + ((push - way * drag) / plant.kA) * FINE;
          velocity = way * next < 0 ? 0 : next;
        }
      }
      position += velocity * FINE;
      if (run.stops && (position < run.stops[0] || position > run.stops[1])) {
        position = Math.max(run.stops[0], Math.min(run.stops[1], position));
        velocity = 0;
      }
    }
  }
  return out;
}
