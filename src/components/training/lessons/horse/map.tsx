import type { JSX, ReactNode } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { FIELD, wrap, type Point, type Pose } from '../../model/field';
import BACK_UP_SHOOT from '!!raw-loader!@site/training/templates/courses/horse/final-src/src/main/deploy/pathplanner/paths/BACK_UP_SHOOT.path';
import DOUBLE_DIP_1 from '!!raw-loader!@site/training/templates/courses/horse/final-src/src/main/deploy/pathplanner/paths/DOUBLE_DIP_1.path';
import DOUBLE_DIP_2_CHEESY from '!!raw-loader!@site/training/templates/courses/horse/final-src/src/main/deploy/pathplanner/paths/DOUBLE_DIP_2_CHEESY.path';
import DOUBLE_DIP_2_OUTLIERS from '!!raw-loader!@site/training/templates/courses/horse/final-src/src/main/deploy/pathplanner/paths/DOUBLE_DIP_2_OUTLIERS.path';

/** The blue half of the field, drawn big: 38 units to a meter. */
const SCALE = 38;
export const HUB: Point = { x: 4.61, y: 4.02 };
export const TOWER: Point = { x: 0.55, y: 3.73 };
export const mx = (x: number) => 5 + x * SCALE;
/** `top` is how many meters of the far side are cut off. */
export const my = (y: number, top = 0) => 2 + (FIELD.y - top - y) * SCALE;

/** Meters of the field's left and right sides can be cut off, to make the picture shorter. */
export function HalfField({ children, top = 0, bottom = 0, 'aria-label': label }: { children: ReactNode; top?: number; bottom?: number; 'aria-label': string }): JSX.Element {
  const high = (FIELD.y - top - bottom) * SCALE;
  return (
    <svg viewBox={`0 0 330 ${high + 4}`} style={{ display: 'block', width: '100%', maxWidth: 460 }} role="img" aria-label={label}>
      <rect x="5" y="2" width="324" height={high} fill="#2a2c30" stroke="#ffffff30" />
      <rect x="1" y="2" width="5" height={high} fill={BLUE} />
      <path d={`M${mx(FIELD.x / 2)} 2V${high + 2}`} stroke="#ffffff40" strokeWidth="2" />
      <rect x={mx(0)} y={my(TOWER.y + 0.6, top)} width={1.1 * SCALE} height={1.2 * SCALE} fill="#34373d" stroke={DIM} />
      <Text x={mx(TOWER.x)} y={my(TOWER.y, top) + 4} text="tower" middle />
      <rect x={mx(HUB.x - 0.6)} y={my(HUB.y + 0.6, top)} width={1.2 * SCALE} height={1.2 * SCALE} fill="#1d3552" stroke={BLUE} strokeWidth="2" />
      <Text x={mx(HUB.x)} y={my(HUB.y, top) + 4} text="hub" middle />
      {children}
    </svg>
  );
}

type File = {
  waypoints: { anchor: Point; prevControl: Point | null; nextControl: Point | null }[];
  rotationTargets: { waypointRelativePos: number; rotationDegrees: number }[];
  eventMarkers: { name: string; waypointRelativePos: number; endWaypointRelativePos: number | null }[];
  goalEndState: { rotation: number };
  idealStartingState: { rotation: number };
};
/** `far` is meters from the start. */
export type Route = { points: (Pose & { far: number })[]; length: number; events: { name: string; from: number; to: number }[] };

const PIECES = 40;
/** The path from PathPlanner's own file, so the drawing is the path the robot really drives. */
export function read(raw: string): Route {
  const file = JSON.parse(raw) as File;
  const last = file.waypoints.length - 1;
  const turns = [{ at: 0, deg: file.idealStartingState.rotation }, ...file.rotationTargets.map((r) => ({ at: r.waypointRelativePos, deg: r.rotationDegrees })), { at: last, deg: file.goalEndState.rotation }];
  const heading = (at: number) => {
    const i = Math.max(1, turns.findIndex((r, n) => n > 0 && r.at >= at));
    const [a, b] = [turns[i - 1], turns[i]];
    const from = (a.deg * Math.PI) / 180;
    const by = wrap((b.deg * Math.PI) / 180 - from);
    return from + by * Math.min(1, (at - a.at) / (b.at - a.at || 1));
  };
  const points: Route['points'] = [];
  for (let i = 0; i < last; i++) {
    const [a, b] = [file.waypoints[i], file.waypoints[i + 1]];
    for (let k = i ? 1 : 0; k <= PIECES; k++) {
      const t = k / PIECES;
      const mix = (of: 'x' | 'y') => (1 - t) ** 3 * a.anchor[of] + 3 * (1 - t) ** 2 * t * a.nextControl![of] + 3 * (1 - t) * t * t * b.prevControl![of] + t ** 3 * b.anchor[of];
      const p = { x: mix('x'), y: mix('y') };
      const before = points.at(-1);
      points.push({ ...p, heading: heading(i + t), far: before ? before.far + Math.hypot(p.x - before.x, p.y - before.y) : 0 });
    }
  }
  const farAt = (at: number) => points[Math.round(at * PIECES)].far;
  return { points, length: points.at(-1)!.far, events: file.eventMarkers.map((e) => ({ name: e.name, from: farAt(e.waypointRelativePos), to: farAt(e.endWaypointRelativePos ?? e.waypointRelativePos) })) };
}
export const PATHS = { BACK_UP_SHOOT: read(BACK_UP_SHOOT), DOUBLE_DIP_1: read(DOUBLE_DIP_1), DOUBLE_DIP_2_CHEESY: read(DOUBLE_DIP_2_CHEESY), DOUBLE_DIP_2_OUTLIERS: read(DOUBLE_DIP_2_OUTLIERS) };

/** Where the robot is after driving `far` meters of a path. */
export const along = (route: Route, far: number) => route.points.find((p) => p.far >= far) ?? route.points.at(-1)!;
/** The same path on the other side of the field, like PathPlanner's `mirrorPath()`. */
export const mirrored = (route: Route): Route => ({ ...route, points: route.points.map((p) => ({ ...p, y: FIELD.y - p.y, heading: -p.heading })) });

export const line = (points: Point[], top = 0) => points.map((p, i) => `${i ? 'L' : 'M'}${mx(p.x).toFixed(1)} ${my(p.y, top).toFixed(1)}`).join('');
export const deg = (r: number) => (r * 180) / Math.PI;
export const FAINT = { stroke: INK, opacity: 0.5 };
