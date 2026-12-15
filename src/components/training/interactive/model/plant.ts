/**
 * A motor spinning something, run by the same control loop a robot uses: the controller decides every
 * 20 ms, the physics moves every 1 ms. Whole runs are worked out at once, so a graph can follow a slider.
 */
export type Plant = {
  /** Volts to overcome friction, volts per rad/s, volts per rad/s². */
  kS: number;
  kV: number;
  kA: number;
};
export type Gains = { kS?: number; kV?: number; kP?: number; kI?: number; kD?: number };
export type Sample = { t: number; goal: number; value: number; velocity: number; volts: number };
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
  /** Added to the controller's output; sees what it would see on a robot. */
  boost?: (s: { t: number; goal: number; velocity: number }) => number;
  /** Position only: plan a smooth move to the goal with these limits instead of chasing it directly. */
  profile?: { velocity: number; acceleration: number };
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

export function simulate(run: Run): Sample[] {
  const { plant, gains, seconds, of } = run;
  const { kS = 0, kV = 0, kP = 0, kI = 0, kD = 0 } = gains;
  const out: Sample[] = [];
  let position = 0;
  let velocity = 0;
  let sum = 0;
  let before: number | undefined;
  let plan = { p: 0, v: 0 };
  let was = true;
  const steps = Math.round(seconds / LOOP);
  for (let i = 0; i <= steps; i++) {
    const t = i * LOOP;
    const asked = run.goal(t);
    const on = run.on ? run.on(t) : true;
    const value = of === 'velocity' ? velocity : position;
    let goal = asked;
    let volts = 0;
    if (on) {
      if (!was && run.resets) {
        plan = { p: position, v: velocity };
        sum = 0;
        before = undefined;
      }
      let speed = of === 'velocity' ? asked : 0;
      if (run.profile && of === 'position') {
        plan = profileStep(plan, asked, run.profile, LOOP);
        goal = plan.p;
        speed = plan.v;
      }
      const error = goal - value;
      sum += error * LOOP;
      const change = before === undefined ? 0 : (error - before) / LOOP;
      before = error;
      volts = kS * Math.sign(speed) + kV * speed + kP * error + kI * sum + kD * change;
      volts += run.boost?.({ t, goal, velocity }) ?? 0;
      volts = clamp(volts, 12);
    }
    was = on;
    out.push({ t, goal, value, velocity, volts });
    const load = (run.loads ?? []).reduce((v, l) => v + (t >= l.from - 1e-9 && t < l.to - 1e-9 ? l.volts : 0), 0);
    for (let j = 0; j < LOOP / FINE - 1e-6; j++) {
      if (!on && run.hand) {
        velocity = run.hand(t);
      } else {
        const push = volts - plant.kV * velocity;
        const drag = plant.kS + load;
        // Friction holds a stopped mechanism until the push beats it, and can't turn it around.
        if (Math.abs(velocity) < 1e-6 && Math.abs(push) <= drag) velocity = 0;
        else {
          const way = Math.abs(velocity) < 1e-6 ? Math.sign(push) : Math.sign(velocity);
          const next = velocity + ((push - way * drag) / plant.kA) * FINE;
          velocity = way * next < 0 ? 0 : next;
        }
      }
      position += velocity * FINE;
    }
  }
  return out;
}
