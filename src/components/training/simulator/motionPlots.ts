import { planMotion, type Limits, type Sample } from '../model/plant';
import type { Plot } from './Bench';

/**
 * A profile's speed, acceleration and jerk on one graph, with the real speed over them. They're very different
 * sizes, so each is a percentage of its own limit (for a
 * wheel, speed's limit is its goal); the readout gives the real numbers. A trapezoid has no jerk
 * limit: its jerk is a spike that runs off the graph.
 */
export function motionPlots(run: Sample[], goal: (t: number) => number, limits: Limits, unit: string, of: 'position' | 'velocity' = 'position'): Plot[] {
  const plan = planMotion(goal, limits, run.at(-1)!.t, of);
  type Line = [number, number][];
  const share = (points: Line, limit: number, per: string) => ({
    // Points between two equal ones add nothing to the line.
    points: points.filter(([, v], i) => v !== points[i - 1]?.[1] || v !== points[i + 1]?.[1]).map(([t, v]): [number, number] => [t, (v / limit) * 100]),
    real: { times: limit / 100, unit: unit + per },
  });
  return [
    {
      label: 'Planned speed, acceleration and jerk, and the real speed, as percentages of their limits',
      height: 170,
      min: -130,
      max: 130,
      series: [
        { name: 'Planned speed', goal: true, ...share(plan.map((x) => [x.t, x.speed]), limits.velocity, '/s') },
        { name: 'Real speed', ...share(run.map((x) => [x.t, x.velocity]), limits.velocity, '/s') },
        { name: 'Planned acceleration', ...share(plan.map((x) => [x.t, x.acceleration]), limits.acceleration, '/s²') },
        { name: 'Planned jerk', ...share(plan.map((x) => [x.t, x.jerk]), limits.jerk ?? limits.acceleration * 20, '/s³') },
      ],
    },
  ];
}
