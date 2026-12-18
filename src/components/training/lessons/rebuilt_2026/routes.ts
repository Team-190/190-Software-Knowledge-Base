import { length, minus } from '../../model/field';
import { read, type Route } from '../horse/map';
import DEPOT from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/DEPOT.path';
import FOLLOW_DEPOT_2 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/FOLLOW_DEPOT_2.path';
import FOLLOW_DEPOT_2_BC from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/FOLLOW_DEPOT_2_BC.path';
import FOLLOW_FEED_1 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/FOLLOW_FEED_1.path';
import FOLLOW_FEED_FULL_2 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/FOLLOW_FEED_FULL_2.path';
import FOLLOW_FEED_MIDDLE_2 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/FOLLOW_FEED_MIDDLE_2.path';
import LEFT_HALF_SWEEP from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/LEFT_HALF_SWEEP.path';
import OP_1 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/OP_1.path';
import OP_1_CROSS from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/OP_1_CROSS.path';
import OP_2 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/OP_2.path';
import RIGHT_HALF_SWEEP_1_FLIP from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/RIGHT_HALF_SWEEP_1_FLIP.path';
import RIGHT_HALF_SWEEP_2 from '!!raw-loader!@site/training/turnover/final-src/src/main/deploy/pathplanner/paths/RIGHT_HALF_SWEEP_2.path';
import V1_RETURN from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/pathplanner/paths/V1_RETURN.path';
import V1_SIMPLE from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/pathplanner/paths/V1_SIMPLE.path';
import CLIMB from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/v1_doomspiral/choreo/CLIMB.traj';
import DEPOT_1 from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/v1_doomspiral/choreo/DEPOT_AND_XXX_PATH_1.traj';
import DEPOT_2 from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/v1_doomspiral/choreo/DEPOT_AND_BACK_HUB_PATH_2.traj';
import ANTI_BUCKS from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/v1_doomspiral/choreo/LEFT_TRENCH_ANTI_BUCKS.traj';
import ANTI_BUCKS_CROSSES from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/v1_doomspiral/choreo/LEFT_TRENCH_ANTI_BUCKS_CROSSES.traj';
import SIMPLE_CROSSES from '!!raw-loader!@site/training/doomspiral/final-src/src/main/deploy/v1_doomspiral/choreo/LEFT_TRENCH_SIMPLE_CROSSES.traj';

/** A route that also knows when the robot is at each point. Choreo plans that; for PathPlanner's paths it's a steady guess. */
export type Timed = Route & { seconds: number; times: number[] };

const PACE = 2.3; // meters per second, about what these paths average
const steady = (route: Route): Timed => ({ ...route, seconds: route.length / PACE, times: route.points.map((p) => p.far / PACE) });
/** A trajectory from Choreo's own file. */
export function choreo(raw: string): Timed {
  const { samples } = (JSON.parse(raw) as { trajectory: { samples: { t: number; x: number; y: number; heading: number }[] } }).trajectory;
  let far = 0;
  const points = samples.map(({ x, y, heading }, i) => ({ x, y, heading, far: (far += i ? length(minus({ x, y }, samples[i - 1])) : 0) }));
  return { points, length: far, events: [], seconds: samples.at(-1)!.t, times: samples.map((s) => s.t) };
}
/** Where the robot is `t` seconds into a route. */
export const when = (route: Timed, t: number) => route.points[Math.max(0, route.times.findIndex((x) => x >= Math.min(t, route.seconds) - 1e-9))];

export const TURNOVER = Object.fromEntries(
  Object.entries({ DEPOT, FOLLOW_DEPOT_2, FOLLOW_DEPOT_2_BC, FOLLOW_FEED_1, FOLLOW_FEED_FULL_2, FOLLOW_FEED_MIDDLE_2, LEFT_HALF_SWEEP, OP_1, OP_1_CROSS, OP_2, RIGHT_HALF_SWEEP_1_FLIP, RIGHT_HALF_SWEEP_2 }).map(([name, raw]) => [name, steady(read(raw))]),
) as Record<'DEPOT' | 'FOLLOW_DEPOT_2' | 'FOLLOW_DEPOT_2_BC' | 'FOLLOW_FEED_1' | 'FOLLOW_FEED_FULL_2' | 'FOLLOW_FEED_MIDDLE_2' | 'LEFT_HALF_SWEEP' | 'OP_1' | 'OP_1_CROSS' | 'OP_2' | 'RIGHT_HALF_SWEEP_1_FLIP' | 'RIGHT_HALF_SWEEP_2', Timed>;
export const DOOMSPIRAL = {
  V1_SIMPLE: steady(read(V1_SIMPLE)),
  V1_RETURN: steady(read(V1_RETURN)),
  CLIMB: choreo(CLIMB),
  DEPOT_1: choreo(DEPOT_1),
  DEPOT_2: choreo(DEPOT_2),
  ANTI_BUCKS: choreo(ANTI_BUCKS),
  ANTI_BUCKS_CROSSES: choreo(ANTI_BUCKS_CROSSES),
  SIMPLE_CROSSES: choreo(SIMPLE_CROSSES),
};
