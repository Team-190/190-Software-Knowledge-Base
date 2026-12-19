#!/usr/bin/env python3
"""Converts Choreo trajectories (.traj, schema v3) into PathPlanner paths (.path, format 2025.0).

The training tracks teach one path tool, PathPlanner, so the porters run this on the team's Choreo
trajectories and the robots follow the result with AutoBuilder.followPath. The route stays the
team's: every Choreo waypoint becomes a PathPlanner anchor (plus extra anchors where one curve per
segment strays more than REFINE from Choreo's route), and each segment's two Bezier control
points are fitted (least squares) to the samples Choreo generated between those waypoints, with
their directions taken from Choreo's velocity at the waypoints.

  - Headings: the start and end headings become idealStartingState / goalEndState, and the heading
    Choreo planned at every waypoint in between becomes a rotation target. Extra targets are added
    halfway through a segment when Choreo's heading there is far from a straight blend.
  - Constraints: a MaxVelocity / MaxAngularVelocity over the whole path becomes the global
    constraint; one over part of the path becomes a constraint zone. A StopPoint in the middle
    becomes a short slow zone (PathPlanner has no stop inside one path). KeepInRectangle and
    KeepInLane have no PathPlanner equivalent and are dropped: the fitted route already stays where
    Choreo kept it.
  - Events become event markers with the same name (bind them with EventTrigger in Java).

It prints, for every path, how far the PathPlanner curve gets from Choreo's samples.

Usage:
  choreo2pathplanner.py <choreo dir> <pathplanner dir> [--only NAME ...] [--max-deviation M]
<pathplanner dir> is the folder with settings.json; paths are written to its paths/ folder.
"""
import argparse
import json
import math
import sys
from pathlib import Path

SLOW_STOP = 0.3  # m/s, the speed limit around a stop in the middle of a path
STOP_HALF_WIDTH = 0.08  # in waypoint-relative units, each side of the stop
HEADING_EXTRA = math.radians(15)  # add a mid-segment rotation target past this much error
REFINE = 0.03  # m: add an anchor where a segment is farther than this from Choreo's route


def val(v):
    return v['val'] if isinstance(v, dict) else v


def bezier(p0, p1, p2, p3, u):
    a = (1 - u) ** 3
    b = 3 * (1 - u) ** 2 * u
    c = 3 * (1 - u) * u * u
    d = u ** 3
    return (a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1])


def unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n) if n > 1e-9 else None


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def wrap(a):
    return math.atan2(math.sin(a), math.cos(a))


def direction(samples, k, step):
    """The direction of travel at sample k: its velocity, or if it's stopped, the velocity of the
    nearest moving sample in the `step` direction (or, failing that, the chord to the next point)."""
    j = k
    while 0 <= j < len(samples):
        d = unit((samples[j]['vx'], samples[j]['vy']))
        if d:
            return d
        j += step
    return None


def fit_segment(pts, p0, p3, d0, d1):
    """Least-squares lengths a, b for P1 = p0 + a d0 and P2 = p3 - b d1 so the curve passes close to
    pts (chord-length parameterized). Returns the two control points."""
    chord = math.dist(p0, p3)
    if chord < 1e-6:
        return p0, p3
    # Chord-length parameter of each sample along the polyline p0 -> pts -> p3.
    poly = [p0, *pts, p3]
    acc = [0.0]
    for i in range(1, len(poly)):
        acc.append(acc[-1] + math.dist(poly[i - 1], poly[i]))
    total = acc[-1] or 1.0
    us = [s / total for s in acc[1:-1]]
    # Residual r(u) = B(u) - target, linear in a and b:
    #   B(u) = base(u) + a * c(u) d0 - b * e(u) d1, with c = 3(1-u)^2 u, e = 3(1-u)u^2
    saa = sab = sbb = sa = sb = 0.0
    for u, q in zip(us, pts):
        base = bezier(p0, p0, p3, p3, u)
        c = 3 * (1 - u) ** 2 * u
        e = 3 * (1 - u) * u * u
        va = (c * d0[0], c * d0[1])
        vb = (-e * d1[0], -e * d1[1])
        r = sub(q, base)
        saa += va[0] ** 2 + va[1] ** 2
        sbb += vb[0] ** 2 + vb[1] ** 2
        sab += va[0] * vb[0] + va[1] * vb[1]
        sa += va[0] * r[0] + va[1] * r[1]
        sb += vb[0] * r[0] + vb[1] * r[1]
    det = saa * sbb - sab * sab
    a = b = chord / 3
    if len(us) >= 2 and abs(det) > 1e-12:
        a = (sa * sbb - sb * sab) / det
        b = (saa * sb - sab * sa) / det
    # Keep the handles sane: pointing the right way and not longer than the segment.
    lo, hi = 0.05 * chord, 0.9 * chord
    a = min(hi, max(lo, a))
    b = min(hi, max(lo, b))
    return (p0[0] + a * d0[0], p0[1] + a * d0[1]), (p3[0] - b * d1[0], p3[1] - b * d1[1])


def position(where, n_waypoints):
    if where == 'first':
        return 0
    if where == 'last':
        return n_waypoints - 1
    return int(where)


def r(x, digits=4):
    return round(x, digits)


def to_polyline(p, curve):
    """Distance from p to a polyline."""
    best = math.inf
    for a, b in zip(curve, curve[1:]):
        ab = sub(b, a)
        l2 = ab[0] ** 2 + ab[1] ** 2
        t = 0 if l2 == 0 else max(0, min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2))
        best = min(best, math.dist(p, (a[0] + t * ab[0], a[1] + t * ab[1])))
    return best


def fit(samples, idx):
    """Anchors and fitted control points for anchors at the sample indices idx."""
    anchors = [(samples[i]['x'], samples[i]['y']) for i in idx]
    out_dir = [direction(samples, i, +1) for i in idx]  # leaving an anchor
    in_dir = [direction(samples, i, -1) for i in idx]  # arriving at an anchor
    for k in range(len(idx)):
        if out_dir[k] is None and k + 1 < len(idx):
            out_dir[k] = unit(sub(anchors[k + 1], anchors[k]))
        if in_dir[k] is None and k > 0:
            in_dir[k] = unit(sub(anchors[k], anchors[k - 1]))
    controls = []
    for k in range(len(idx) - 1):
        pts = [(s['x'], s['y']) for s in samples[idx[k] + 1 : idx[k + 1]]]
        d0 = out_dir[k] or (1.0, 0.0)
        d1 = in_dir[k + 1] or d0
        controls.append(fit_segment(pts, anchors[k], anchors[k + 1], d0, d1))
    return anchors, controls


def segment_error(samples, idx, anchors, controls, k):
    """(worst distance, sample index) of the samples on segment k."""
    curve = [bezier(anchors[k], *controls[k], anchors[k + 1], i / 60) for i in range(61)]
    worst = (0.0, None)
    for j in range(idx[k] + 1, idx[k + 1]):
        d = to_polyline((samples[j]['x'], samples[j]['y']), curve)
        if d > worst[0]:
            worst = (d, j)
    return worst


def convert(traj, settings):
    """Returns (path JSON, max deviation in meters), or (None, reason) when there's nothing to follow."""
    params = traj['params']
    samples = traj['trajectory']['samples']
    times = traj['trajectory']['waypoints']
    wps = params['waypoints']
    if not samples or len(times) < 2:
        return None, 'no generated trajectory'
    if samples[-1]['t'] < 0.05:
        return None, f'stands still ({samples[-1]["t"] * 1000:.2f} ms long): use a pose instead of a path'
    if len(times) != len(wps):
        return None, 'waypoints changed since the trajectory was generated: regenerate it in Choreo'
    n = len(wps)
    # The sample Choreo put on each of its waypoints, then extra anchors wherever one Bezier per
    # segment can't stay within REFINE of Choreo's route.
    orig = [min(range(len(samples)), key=lambda k: abs(samples[k]['t'] - t)) for t in times]
    idx = list(orig)
    for _ in range(4 * n):
        anchors, controls = fit(samples, idx)
        errors = [segment_error(samples, idx, anchors, controls, k) for k in range(len(idx) - 1)]
        worst = max(range(len(errors)), key=lambda k: errors[k][0])
        d, j = errors[worst]
        if d <= REFINE or j is None or min(j - idx[worst], idx[worst + 1] - j) < 2:
            break
        idx.insert(worst + 1, j)
    anchors, controls = fit(samples, idx)
    m = len(idx)
    at = {k: idx.index(orig[k]) for k in range(n)}  # Choreo waypoint -> PathPlanner waypoint
    anchor_t = [samples[i]['t'] for i in idx]

    waypoints = []
    for k in range(m):
        waypoints.append(
            {
                'anchor': {'x': r(anchors[k][0]), 'y': r(anchors[k][1])},
                'prevControl': None if k == 0 else {'x': r(controls[k - 1][1][0]), 'y': r(controls[k - 1][1][1])},
                'nextControl': None if k == m - 1 else {'x': r(controls[k][0][0]), 'y': r(controls[k][0][1])},
                'isLocked': False,
                'linkedName': None,
            }
        )

    # Headings: at every anchor, plus halfway through a segment where Choreo turns unevenly.
    heading = [samples[i]['heading'] for i in idx]
    rotation_targets = [{'waypointRelativePos': k, 'rotationDegrees': r(math.degrees(wrap(heading[k])), 2)} for k in range(1, m - 1)]
    for k in range(m - 1):
        mid_t = (anchor_t[k] + anchor_t[k + 1]) / 2
        j = min(range(idx[k], idx[k + 1] + 1), key=lambda i: abs(samples[i]['t'] - mid_t))
        blend = heading[k] + wrap(heading[k + 1] - heading[k]) / 2
        if abs(wrap(samples[j]['heading'] - blend)) > HEADING_EXTRA:
            rotation_targets.append({'waypointRelativePos': k + 0.5, 'rotationDegrees': r(math.degrees(wrap(samples[j]['heading'])), 2)})
    rotation_targets.sort(key=lambda t: t['waypointRelativePos'])

    # Constraints.
    max_speed = max(math.hypot(s['vx'], s['vy']) for s in samples)
    peak_accel = max(math.hypot(s.get('ax', 0.0), s.get('ay', 0.0)) for s in samples)
    g = {
        'maxVelocity': r(min(settings['maxDriveSpeed'], math.ceil(max_speed * 10) / 10 + 0.1), 2),
        'maxAcceleration': r(min(settings['wheelCOF'] * 9.81, max(2.0, math.ceil(peak_accel * 2) / 2)), 2),
        'maxAngularVelocity': settings['defaultMaxAngVel'],
        'maxAngularAcceleration': settings['defaultMaxAngAccel'],
        'nominalVoltage': settings['defaultNominalVoltage'],
        'unlimited': False,
    }
    zones = []

    def zone(name, lo, hi, **limits):
        zones.append(
            {
                'name': name,
                'minWaypointRelativePos': r(max(0, lo), 3),
                'maxWaypointRelativePos': r(min(m - 1, hi), 3),
                'own': {k: r(v, 2) for k, v in limits.items()},
            }
        )

    for c in params['constraints']:
        kind = c['data']['type']
        props = c['data'].get('props', {})
        lo = at[position(c['from'], n)]
        hi = at[position(c['to'], n)] if c.get('to') is not None else lo
        whole = lo == 0 and hi == m - 1
        if kind == 'MaxVelocity':
            v = val(props['max'])
            if whole:
                g['maxVelocity'] = r(min(g['maxVelocity'], v), 2)
            else:
                zone(f'Max speed {v:g} m/s', lo, hi if hi > lo else lo + STOP_HALF_WIDTH, maxVelocity=v)
        elif kind == 'MaxAngularVelocity':
            w = math.degrees(val(props['max']))
            if whole:
                g['maxAngularVelocity'] = r(min(g['maxAngularVelocity'], w), 1)
            else:
                zone(f'Max turn {w:.0f} deg/s', lo, hi if hi > lo else lo + STOP_HALF_WIDTH, maxAngularVelocity=w)
        elif kind == 'StopPoint' and 0 < lo < m - 1:
            zone(f'Stop at Choreo waypoint {position(c["from"], n)}', lo - STOP_HALF_WIDTH, lo + STOP_HALF_WIDTH, maxVelocity=SLOW_STOP)
        # KeepInRectangle, KeepInLane, KeepOutCircle, PointAt...: no PathPlanner equivalent.
    for z in zones:  # a zone keeps its own limit (never above the global one) and takes the rest from g
        own = z.pop('own')
        z['constraints'] = {k: (min(own[k], v) if k in own else v) for k, v in g.items()}

    # Events, placed by time inside their segment.
    def relative_pos(t):
        for k in range(m - 1):
            if anchor_t[k] <= t <= anchor_t[k + 1]:
                span = anchor_t[k + 1] - anchor_t[k]
                return k + ((t - anchor_t[k]) / span if span > 0 else 0)
        return 0 if t < anchor_t[0] else m - 1

    markers = []
    for e in traj.get('events') or []:
        t = e['from'].get('targetTimestamp')
        if t is None:
            t = times[position(e['from']['target'], n)]
        t += val(e['from'].get('offset', 0))
        markers.append({'name': e['name'], 'waypointRelativePos': r(relative_pos(t), 3), 'endWaypointRelativePos': None, 'command': None})

    end_speed = 0 if any(c['data']['type'] == 'StopPoint' and position(c['from'], n) == n - 1 for c in params['constraints']) else r(math.hypot(samples[-1]['vx'], samples[-1]['vy']), 2)
    path = {
        'version': '2025.0',
        'waypoints': waypoints,
        'rotationTargets': rotation_targets,
        'constraintZones': zones,
        'pointTowardsZones': [],
        'eventMarkers': markers,
        'globalConstraints': g,
        'goalEndState': {'velocity': end_speed, 'rotation': r(math.degrees(wrap(heading[-1])), 2)},
        'reversed': False,
        'folder': 'Choreo',
        'idealStartingState': {'velocity': 0, 'rotation': r(math.degrees(wrap(heading[0])), 2)},
        'useDefaultConstraints': False,
    }
    return path, deviation(path, samples)


def deviation(path, samples):
    """The farthest any Choreo sample is from the PathPlanner curve, in meters."""
    wps = path['waypoints']
    curve = []
    for k in range(len(wps) - 1):
        p0 = (wps[k]['anchor']['x'], wps[k]['anchor']['y'])
        p1 = (wps[k]['nextControl']['x'], wps[k]['nextControl']['y'])
        p2 = (wps[k + 1]['prevControl']['x'], wps[k + 1]['prevControl']['y'])
        p3 = (wps[k + 1]['anchor']['x'], wps[k + 1]['anchor']['y'])
        curve += [bezier(p0, p1, p2, p3, i / 100) for i in range(101)]
    return max(to_polyline((s['x'], s['y']), curve) for s in samples)


def settings_from_chor(config):
    """A PathPlanner settings.json (robot config) made from a Choreo project's robot config, for
    robots that only ever had Choreo. PathPlanner's own defaults fill what Choreo doesn't know."""
    fl, bl = config['frontLeft'], config['backLeft']
    bumper = config['bumper']
    mx, my, bx = val(fl['x']), val(fl['y']), val(bl['x'])
    radius, gearing = val(config['radius']), val(config['gearing'])
    return {
        'robotWidth': r(2 * val(bumper['side']), 3),
        'robotLength': r(val(bumper['front']) + val(bumper['back']), 3),
        'holonomicMode': True,
        'pathFolders': ['Choreo'],
        'autoFolders': [],
        'defaultMaxVel': 3.0,
        'defaultMaxAccel': 3.0,
        'defaultMaxAngVel': 540.0,
        'defaultMaxAngAccel': 720.0,
        'defaultNominalVoltage': 12.0,
        'robotMass': r(val(config['mass']), 2),
        'robotMOI': r(val(config['inertia']), 3),
        'robotTrackwidth': r(2 * my, 3),
        'driveWheelRadius': r(radius, 4),
        'driveGearing': r(gearing, 3),
        'maxDriveSpeed': r(val(config['vmax']) / gearing * radius, 2),
        'driveMotorType': 'krakenX60FOC',
        'driveCurrentLimit': 60.0,
        'wheelCOF': r(val(config['cof']), 2),
        'flModuleX': r(mx, 3),
        'flModuleY': r(my, 3),
        'frModuleX': r(mx, 3),
        'frModuleY': r(-my, 3),
        'blModuleX': r(bx, 3),
        'blModuleY': r(my, 3),
        'brModuleX': r(bx, 3),
        'brModuleY': r(-my, 3),
        'bumperOffsetX': 0.0,
        'bumperOffsetY': 0.0,
        'robotFeatures': [],
    }


def convert_dir(choreo_dir, pathplanner_dir, only=None, max_deviation=0.05, log=print):
    """Converts every trajectory in choreo_dir into pathplanner_dir/paths. Returns the names that
    need a look (too far from Choreo, or a hand-drawn path already has the name)."""
    choreo_dir, pathplanner_dir = Path(choreo_dir), Path(pathplanner_dir)
    settings = json.loads((pathplanner_dir / 'settings.json').read_text())
    out = pathplanner_dir / 'paths'
    out.mkdir(parents=True, exist_ok=True)
    failed = []
    for traj_file in sorted(choreo_dir.glob('*.traj')):
        name = traj_file.stem
        if only is not None and name not in only:
            continue
        path, dev = convert(json.loads(traj_file.read_text()), settings)
        if path is None:
            log(f'  skip {name}: {dev}')
            continue
        target = out / f'{name}.path'
        if target.exists() and json.loads(target.read_text()).get('folder') != 'Choreo':
            log(f'  {name}.path already exists and was drawn in PathPlanner, not converted; leaving it')
            failed.append(name)
            continue
        target.write_text(json.dumps(path, indent=2) + '\n')
        flag = '' if dev <= max_deviation else f'  > {max_deviation} m'
        log(f'  {name}: {len(path["waypoints"])} waypoints, {dev * 100:.1f} cm from Choreo{flag}')
        if flag:
            failed.append(name)
    return failed


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('choreo_dir', type=Path)
    ap.add_argument('pathplanner_dir', type=Path)
    ap.add_argument('--only', nargs='*', help='convert only these trajectory names')
    ap.add_argument('--max-deviation', type=float, default=0.05, help='fail if a path is farther than this from Choreo (m)')
    args = ap.parse_args()
    if not (args.pathplanner_dir / 'settings.json').exists():
        chor = next(args.choreo_dir.glob('*.chor'), None)
        if chor is None:
            sys.exit(f'{args.pathplanner_dir}/settings.json is missing and there is no .chor to make it from')
        args.pathplanner_dir.mkdir(parents=True, exist_ok=True)
        (args.pathplanner_dir / 'settings.json').write_text(json.dumps(settings_from_chor(json.loads(chor.read_text())['config']), indent=2) + '\n')
    failed = convert_dir(args.choreo_dir, args.pathplanner_dir, args.only, args.max_deviation)
    if failed:
        sys.exit(f'choreo2pathplanner: {len(failed)} path(s) need a look: {", ".join(failed)}')


if __name__ == '__main__':
    main()
