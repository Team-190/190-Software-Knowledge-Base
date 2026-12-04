#!/usr/bin/env python3
"""First pass of porting one robot from 2k25-Robot-Code onto the training toolchain + GompeiLib.

  python3 training/tools/port_2k25.py <2k25-Robot-Code tree> <robot> <out dir>
  e.g.  ... /tmp/2k25 v3_Poot training/poot/final-src

2k25-Robot-Code main is already on WPILib 2027 (org.wpilib), so unlike port_2k26.py there is no
WPILib import rewrite. What it does:
  1. Collects the files the robot needs, following imports from Robot.java and skipping the other
     robot versions.
  2. Renames packages frc.robot -> first.robot (the 2027 project layout).
  3. Drops the other robots from RobotType switches, Robot.java and Constants.java.
  4. Points util classes GompeiLib already provides at GompeiLib.
The GompeiLib rebuild of drive/elevator/pivots/rollers is hand work, kept in <track>/port-fixes.patch.
"""
import json, os, re, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from javaprune import prune_members, prune_switch_cases, scan, strip_comments

src_repo, robot, out = sys.argv[1:4]
ALL = ('v0_Funky', 'v0_Whiplash', 'v0_GompeivisionTest', 'v1_StackUp', 'v2_Redundancy', 'v3_Poot')
other_robots = [r for r in ALL if r != robot]
ENUM = {r: r.upper() for r in ALL}
ENUM['v0_GompeivisionTest'] = 'V0_GOMPEIVISION_TEST'
other_enums = [ENUM[r] for r in other_robots]
J = Path(src_repo) / 'src/main/java'
files = {str(p.relative_to(J)): p.read_text() for p in (J / 'frc/robot').rglob('*.java')}

# Identifiers that belong to another robot: its classes (V1_StackUpManipulator, ...) and RobotType values.
OTHER = r'\b\w*(?:' + '|'.join([re.escape(r) + r'\w*' for r in other_robots] +
                            [re.escape(r[0].upper() + r[1:]) + r'\w*' for r in other_robots] +
                            [e + r'\w*' for e in other_enums]) + r')'

def is_other_label(name):
    return re.fullmatch(r'(?:RobotType\.)?(?:' + '|'.join(other_enums) + r')(?:_SIM)?', name) is not None

def is_other(path):
    if any(f'/{r}/' in path for r in other_robots): return True
    m = re.search(r'TunerConstants(V\d_\w+)\.java$', path)
    return bool(m) and m.group(1).lower() != robot.lower()

def mechanical(text):
    """Rewrites that apply to every 2025 robot, done before collecting files so the util classes
    they replace become unreachable."""
    # GompeiLib's @Trace aspect replaces the hand-placed tracer calls.
    text = re.sub(r'\n[ \t]*(?:Internal|External)LoggedTracer\.\w+\([^;]*\);', '', text)
    text = re.sub(r'import frc\.robot\.util\.(?:Internal|External)LoggedTracer;\n', '', text)
    # LoggedTunableNumber -> GompeiLib tunables (WPILib Tunable<Double>; .get() reads the same).
    # Static LoggedTunableNumber.updateAll(): WPILib tunables update themselves.
    text = re.sub(r'\n[ \t]*LoggedTunableNumber\.\w+\([^;]*\);', '', text)
    if 'LoggedTunableNumber' in text:
        text = text.replace('new LoggedTunableNumber(', 'GompeiTunables.value(')
        text = re.sub(r'\bLoggedTunableNumber\b', 'Tunable<Double>', text)
        # value("x", 80) would infer Tunable<Integer>
        text = re.sub(r'(GompeiTunables\.value\(\s*"[^"]*",\s*-?\d+)(\s*\))', r'\1.0\2', text)
        text = text.replace('import frc.robot.util.Tunable<Double>;\n',
                            'import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;\nimport org.wpilib.tunable.Tunable;\n')
    # GompeiLib components register their own gain/constraint listeners, so LTNUpdater goes.
    text = re.sub(r'\n[ \t]*LTNUpdater\.\w+\([^;]*\);', '', text)
    text = text.replace('import frc.robot.util.LTNUpdater;\n', '')
    return gompeilib_api(text)

# How code outside the rebuilt subsystems reaches them, the same for every 2025 robot.
ALIGN = r'DriveConstants\s*\.\s*ALIGN_ROBOT_TO_APRIL_TAG_CONSTANTS\s*\.\s*'
ALIGN_AXES = {'x': ('xGains', 'xConstraints', 'MetersPerSecond', 'Meters'),
              'y': ('yGains', 'yConstraints', 'MetersPerSecond', 'Meters'),
              'omega': ('rotationGains', 'rotationConstraints', 'RadiansPerSecond', 'Radians')}

def gompeilib_api(text):
    chain = lambda *parts: r'\s*\.\s*'.join(re.escape(p) for p in parts)
    before = text
    # The 2025 reef-align PID constants are GompeiLib AutoAlignConstants (Gains + constraints).
    for a, (g, c, vu, pu) in ALIGN_AXES.items():
        for k in ('kP', 'kD'):
            text = re.sub(ALIGN + chain(a + 'PIDConstants()', k + '()', 'get()'),
                          f'DriveConstants.AUTO_ALIGN_CONSTANTS.{g}().{k}().get()', text)
        text = re.sub(ALIGN + chain(a + 'PIDConstants()', 'maxVelocity()', 'get()'),
                      f'DriveConstants.AUTO_ALIGN_CONSTANTS.{c}().maxVelocity().get().in({vu})', text)
        text = re.sub(ALIGN + chain(a + 'PIDConstants()', 'tolerance()', 'get()'),
                      f'DriveConstants.AUTO_ALIGN_CONSTANTS.{c}().goalTolerance().get().in({pu})', text)
    text = re.sub(ALIGN + chain('positionThresholdMeters()', 'get()'),
                  'DriveConstants.AUTO_ALIGN_CONSTANTS.linearThreshold().get().in(Meters)', text)
    for old, new in [('rotation_Kp', 'AUTO_ROTATION_GAINS.kP'), ('rotation_Kd', 'AUTO_ROTATION_GAINS.kD'),
                     ('translation_Kp', 'AUTO_TRANSLATION_GAINS.kP'), ('translation_Kd', 'AUTO_TRANSLATION_GAINS.kD')]:
        text = re.sub(r'DriveConstants\.AUTO_GAINS\.' + old + r'\(\)', 'DriveConstants.' + new + '()', text)
    if text != before and 'import static org.wpilib.units.Units.*;' not in text:
        text = re.sub(r'^(package [\w.]+;\n)', r'\1\nimport static org.wpilib.units.Units.*;\n', text, count=1, flags=re.M)
    # Shared code (climber, funnel) opened its CANivore through one robot's tuner file
    # (TunerConstantsV1_StackUp.kCANBus). Every robot's drive bus is the same CANivore; use this
    # robot's, so no robot's code reaches into another's tuner constants.
    if re.search(r'TunerConstantsV\d_\w+\.kCANBus', text) and 'class DriveConstants' not in text:
        text = re.sub(r'TunerConstantsV\d_\w+\.kCANBus', 'DriveConstants.DRIVE_CONFIG.canBus()', text)
        text = re.sub(r'import frc\.robot\.subsystems\.shared\.drive\.TunerConstantsV\d_\w+;\n', '', text)
        if 'import frc.robot.subsystems.shared.drive.DriveConstants;' not in text and 'package frc.robot.subsystems.shared.drive;' not in text:
            text = re.sub(r'^(import )', r'import frc.robot.subsystems.shared.drive.DriveConstants;\n\1', text, count=1, flags=re.M)
    # One VirtualSubsystem list: GompeiLib's (Vision registers there), so Robot's periodicAll()
    # runs vision too. The team's copy of the class is identical.
    text = text.replace('import frc.robot.util.VirtualSubsystem;',
                        'import edu.wpi.team190.gompeilib.core.utility.VirtualSubsystem;')
    # Cameras are GompeiLib's.
    text = text.replace('import frc.robot.subsystems.shared.vision.Camera;',
                        'import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;')
    # The state-machine view of the elevator is the Elevator itself.
    text = text.replace('import frc.robot.subsystems.shared.elevator.Elevator.ElevatorFSM;\n', '')
    if re.search(r'\bElevatorFSM\b', text) and 'package frc.robot.subsystems.shared.elevator;' not in text:
        text = re.sub(r'\bElevatorFSM\b', 'Elevator', text)
        if 'import frc.robot.subsystems.shared.elevator.Elevator;' not in text:
            text = re.sub(r'^(import )', r'import frc.robot.subsystems.shared.elevator.Elevator;\n\1', text, count=1, flags=re.M)
    # GompeiLib needs the mode, tuning flag and loop period before any constants class loads.
    if re.search(r'^public class Robot extends LoggedRobot', text, re.M):
        text = text.replace('    super(Constants.LOOP_PERIOD_SECONDS);\n', '''    super(Constants.LOOP_PERIOD_SECONDS);
    // GompeiLib reads the mode, tuning flag and loop period from here (its tunables and
    // components need it before any constants class loads).
    GompeiLib.init(
        edu.wpi.team190.gompeilib.core.robot.RobotMode.valueOf(Constants.getMode().name()),
        Constants.TUNING_MODE,
        Constants.LOOP_PERIOD_SECONDS);
''', 1)
        text = re.sub(r'^(import )', r'import edu.wpi.team190.gompeilib.core.GompeiLib;\n\1', text, count=1, flags=re.M)
    return text

def resolve_robot_checks(text):
    """`Constants.ROBOT.equals(RobotType.X)` is a constant once there's one robot: true for this robot
    (real or sim), false for the others. Replace it, then fold the boolean leftovers, so a method
    with one such check isn't pruned as "another robot's"."""
    def lit(m):
        return 'true' if m.group(1) in (ENUM[robot], ENUM[robot] + '_SIM') else 'false'
    text = re.sub(r'(?:Constants\.)?ROBOT\s*\.equals\(\s*(?:Constants\.)?RobotType\.(\w+)\s*\)', lit, text)
    text = re.sub(r'(?:Constants\.)?ROBOT\s*==\s*(?:Constants\.)?RobotType\.(\w+)\b', lit, text)
    for _ in range(4):
        # only grouping parentheses, never a call's argument list like setEnabled(true)
        text = re.sub(r'(?<![\w)\]])(?<!if )(?<!while )\(\s*(true|false)\s*\|\|\s*\1\s*\)', r'\1', text)
        text = re.sub(r'(?<![\w)\]])(?<!if )(?<!while )\(\s*(true|false)\s*\)', r'\1', text)
        text = re.sub(r'!\s*true\b', 'false', text)
        text = re.sub(r'!\s*false\b', 'true', text)
        text = re.sub(r'\s*\|\|\s*false\b', '', text)
        text = re.sub(r'\bfalse\s*\|\|\s*', '', text)
        text = re.sub(r'\s*&&\s*true\b', '', text)
        text = re.sub(r'\btrue\s*&&\s*', '', text)
        text = re.sub(r'(?<![\w)\]])(?<!if )(?<!while )\([^()|&]*?\s*\|\|\s*true\)', 'true', text)  # (x || true)
    # `true ? a : b` -> a, `false ? a : b` -> b
    while (m := re.search(r'\b(true|false)\s*\?', text)):
        colon = scan(text, m.end(), lambda t, j: t[j] == ':')
        end = scan(text, colon + 1, lambda t, j: t[j] in ';,')
        keep = text[m.end():colon] if m.group(1) == 'true' else text[colon + 1:end]
        text = text[:m.start()] + keep.strip() + text[end:]
    return text

def prune(f, text):
    """Drop other robots' switch cases first (so a method isn't lost just for containing them), then
    any class member that still mentions another robot."""
    if is_other(f): return text
    # The robot this project is (in sim): set before pruning, or `ROBOT = RobotType.V3_POOT` would
    # look like another robot's line and be dropped.
    text = re.sub(r'ROBOT = RobotType\.\w+;', f'ROBOT = RobotType.{ENUM[robot]}_SIM;', text)
    text = resolve_robot_checks(mechanical(text))
    own = lambda n: re.fullmatch(rf'(?:RobotType\.)?{ENUM[robot]}(?:_SIM)?', n) is not None
    text = prune_switch_cases(text, is_other_label, own, OTHER)
    return drop_unused_imports(prune_members(text, OTHER))

def drop_unused_imports(text):
    """Pruning leaves imports of classes nothing uses any more; they would keep dead files reachable."""
    code = strip_comments(re.sub(r'^import .*$', '', text, flags=re.M))
    def keep(m):
        name = m.group(2).rsplit('.', 1)[-1]
        return m.group(0) if name == '*' or re.search(rf'\b{re.escape(name)}\b', code) else ''
    return re.sub(r'^import (static )?(frc\.robot\.[\w.*]+);\n', keep, text, flags=re.M)

files = {f: prune(f, t) for f, t in files.items()}

def to_file(name):
    p = name.replace('.', '/')
    while p:
        if p + '.java' in files: return p + '.java'
        p = p.rsplit('/', 1)[0] if '/' in p else ''

seen, todo = set(), ['frc/robot/Robot.java', 'frc/robot/Main.java']
while todo:
    f = todo.pop()
    if f in seen: continue
    seen.add(f)
    text = files[f]
    for m in re.findall(r'import (?:static )?(frc\.robot\.[\w.]+)', text):
        t = to_file(m)
        if t and not is_other(t): todo.append(t)
    for m in re.findall(r'import (?:static )?(frc\.robot\.[\w.]+)\.\*;', text):
        pdir = m.replace('.', '/')
        todo += [g for g in files if os.path.dirname(g) == pdir and not is_other(g)
                 and re.search(r'\b' + Path(g).stem + r'\b', text)]
    pkg = os.path.dirname(f)
    for g in files:
        if os.path.dirname(g) == pkg and g not in seen and not is_other(g):
            if re.search(r'\b' + Path(g).stem + r'\b', text): todo.append(g)

def drop_other_robots(text):
    for r in other_robots:
        text = re.sub(rf'import (static )?frc\.robot\.subsystems\.{r}\.[\w.*]+;\n', '', text)
        text = re.sub(rf'import (static )?frc\.robot\.[\w.]*{r}\w*;\n', '', text, flags=re.I)
    # RobotType enum constants
    text = re.sub(r'\n[ \t]*(?:' + '|'.join(other_enums) + r')(?:_SIM)?,', '', text)
    return text

def rewrite(text):
    return re.sub(r'\bfrc\.robot\b', 'first.robot', text)

outp = Path(out) / 'src/main/java'
if outp.exists(): shutil.rmtree(outp)
for f in sorted(seen):
    rel = f.replace('frc/robot', 'first/robot', 1)
    text = rewrite(drop_other_robots(files[f]))
    if Path(f).name == 'Constants.java':
        text = re.sub(r'ROBOT = RobotType\.\w+;', f'ROBOT = RobotType.{ENUM[robot]}_SIM;', text)
    dest = outp / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(text)
# Deploy files: only this robot's folder (Robot.java points Choreo at deploy/<robot>/choreo).
# --deploy-from <robot>: this robot's deploy folder is missing on main (StackUp's trajectories were
# never moved when the deploy folder was split per robot), so use that robot's, which has them.
deploy_robot = sys.argv[sys.argv.index('--deploy-from') + 1] if '--deploy-from' in sys.argv else robot
d = Path(src_repo) / 'src/main/deploy' / deploy_robot.lower()
shutil.rmtree(Path(out) / 'src/main/deploy', ignore_errors=True)
if d.exists():
    shutil.copytree(d, Path(out) / 'src/main/deploy' / robot.lower())

def migrate_choreo(choreo_dir):
    """2025 Choreo wrote .traj schema version 1; the 2027 ChoreoLib only loads version 3. The only
    difference ChoreoLib's loader sees is the version number (samples, splits and event markers are
    unchanged); v3 also embeds the robot config, which Choreo copies from the project file, so do
    the same here."""
    chor = next(choreo_dir.glob('*.chor'), None)
    config = None
    if chor:
        val = lambda v: {k: val(x) for k, x in v.items()} if isinstance(v, dict) and 'val' not in v else (v['val'] if isinstance(v, dict) else v)
        config = {k: val(v) for k, v in json.loads(chor.read_text())['config'].items()}
    for traj in sorted(choreo_dir.glob('*.traj')):
        data = json.loads(traj.read_text())
        if data.get('version') != 1: continue
        data['version'] = 3
        if config is not None:
            data['trajectory'] = {'config': config, **data['trajectory']}
        traj.write_text(json.dumps(data, indent=1) + '\n')

for choreo_dir in (Path(out) / 'src/main/deploy').glob('*/choreo'):
    migrate_choreo(choreo_dir)
print(f'{len(seen)} files -> {out}')

# --reuse-fixes-from <track>: shared files (drive, vision, util, ...) are rebuilt on GompeiLib once,
# in that track's port-fixes.patch. Any file whose raw port here is identical to that track's raw
# port gets that track's rebuilt version (or is deleted if the rebuild deleted it), and the rebuild's
# new files outside robot folders are added. This robot's own patch then only covers what differs.
if '--reuse-fixes-from' in sys.argv:
    import subprocess, tempfile
    other = Path(__file__).resolve().parent.parent / sys.argv[sys.argv.index('--reuse-fixes-from') + 1]
    other_robot = json.load(open(other / 'port.json'))['robot']
    fixed = other / 'final-src/src/main/java'
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, __file__, src_repo, other_robot, tmp], check=True, capture_output=True)
        raw = Path(tmp) / 'src/main/java'
        n = 0
        for p in sorted(outp.rglob('*.java')):
            rel = p.relative_to(outp)
            r, fx = raw / rel, fixed / rel
            if r.exists() and r.read_text() == p.read_text():
                if fx.exists(): p.write_text(fx.read_text())
                else: p.unlink()
                n += 1
        for fx in sorted(fixed.rglob('*.java')):
            rel = fx.relative_to(fixed)
            if not (raw / rel).exists() and not (outp / rel).exists() and not re.search(r'/v\d_', '/' + str(rel)):
                (outp / rel).parent.mkdir(parents=True, exist_ok=True)
                (outp / rel).write_text(fx.read_text()); n += 1
        # deploy files the rebuild added (e.g. pathplanner/settings.json, robot-specific values: the
        # robot's patch overrides them)
        od, md = other / 'final-src/src/main/deploy', Path(out) / 'src/main/deploy'
        for f in od.rglob('*'):
            rel = f.relative_to(od)
            if f.is_file() and not re.match(r'v\d_', rel.parts[0]) and not (md / rel).exists():
                (md / rel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(f, md / rel); n += 1
    print(f'reused {n} rebuilt files from {other.name}')
