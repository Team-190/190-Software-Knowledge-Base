#!/usr/bin/env python3
"""First pass of porting one robot from 2k26-Robot-Code (WPILib 2026) to WPILib 2027.

  python3 training/tools/port_2k26.py <2k26-Robot-Code dir> <2k26-SystemCore-Alpha dir> <robot> <out dir>
  e.g.  ... ~/FRC-190/2k26-Robot-Code ~/FRC-190/2k26-SystemCore-Alpha v2_Turnover training/turnover/final-src

What it does:
  1. Collects the files the robot needs, following imports from Robot.java and skipping the other
     robot versions.
  2. Renames packages frc.robot -> first.robot (the 2027 project layout).
  3. Rewrites WPILib imports with wpilib-2026-to-2027-imports.json (built from the team's own 2027
     port plus the WPILib 2027 jars).
  4. Uses the team's already-ported 2027 copies of shared util classes from 2k26-SystemCore-Alpha.
The result still needs hand fixes for API changes (ChassisSpeeds -> ChassisVelocities etc.); those
are made directly in the output, which is then the course's final-src.
"""
import json, os, re, shutil, subprocess, sys
from pathlib import Path

src_repo, sca_repo, robot, out = sys.argv[1:5]
reuse = sys.argv[sys.argv.index('--reuse-fixes-from') + 1] if '--reuse-fixes-from' in sys.argv else None
other_robots = [r for r in ('v0_Funky', 'v1_DoomSpiral', 'v2_Turnover') if r != robot]
J = Path(src_repo) / 'src/main/java'
IMPORTS = json.load(open(Path(__file__).with_name('wpilib-2026-to-2027-imports.json')))

files = {str(p.relative_to(J)): p.read_text() for p in (J / 'frc/robot').rglob('*.java')}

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
        if t and not any(r in t for r in other_robots): todo.append(t)
    for m in re.findall(r'import (frc\.robot\.[\w.]+)\.\*;', text):  # wildcard: the whole package
        pdir = m.replace('.', '/')
        todo += [g for g in files if os.path.dirname(g) == pdir and not any(r in g for r in other_robots)
                 and re.search(r'\b' + Path(g).stem + r'\b', text)]
    pkg = os.path.dirname(f)
    for g in files:
        if os.path.dirname(g) == pkg and g not in seen and not any(r in g for r in other_robots):
            if re.search(r'\b' + Path(g).stem + r'\b', text): todo.append(g)

# The team's 2027 copies of shared util classes (same names, ported already).
sca_util = Path(sca_repo) / 'src/main/java/first/robot/util'
sca_by_name = {p.name: p for p in sca_util.rglob('*.java')}

def split_args(text, start):
    """Given text[start] just after '(', return (args, end) where end is the index of ')'."""
    depth, args, cur, i = 0, [], '', start
    while True:
        c = text[i]
        if c in '([{': depth += 1
        elif c in ')]}':
            if depth == 0: args.append(cur); return args, i
            depth -= 1
        elif c == ',' and depth == 0: args.append(cur); cur = ''; i += 1; continue
        elif c == '"':
            j = text.index('"', i + 1); cur += text[i:j + 1]; i = j + 1; continue
        cur += c; i += 1

def rewrite(text):
    text = text.replace('frc.robot.util.input.', 'first.robot.util.CV2_input.')
    text = re.sub(r'\bfrc\.robot\b', 'first.robot', text)
    def imp(m):
        static, name = m.group(1) or '', m.group(2)
        if name in IMPORTS: return f'import {static}{IMPORTS[name]};'
        # static member or nested class of a mapped class
        parts = name.split('.')
        for k in range(len(parts) - 1, 0, -1):
            head = '.'.join(parts[:k])
            if head in IMPORTS: return f'import {static}{IMPORTS[head]}.{".".join(parts[k:])};'
        if name.endswith('.*'):
            head = name[:-2]
            for o, n in IMPORTS.items():
                if o.rsplit('.', 1)[0] == head: return f'import {static}{n.rsplit(".", 1)[0]}.*;'
        return m.group(0)
    text = re.sub(r'import (static )?(edu\.wpi\.first\.[\w.*]+);', imp, text)
    # WPILib 2027 renames used outside imports.
    text = re.sub(r'\bChassisSpeeds\b', 'ChassisVelocities', text)
    text = re.sub(r'\.vxMetersPerSecond\b', '.vx', text)
    text = re.sub(r'\.vyMetersPerSecond\b', '.vy', text)
    text = re.sub(r'\.omegaRadiansPerSecond\b', '.omega', text)
    text = re.sub(r'\bSwerveModuleState\b', 'SwerveModuleVelocity', text)
    # More WPILib 2027 renames (constants became UPPER_CASE, some statics moved classes).
    for a, b in [('Rotation2d.kZero', 'Rotation2d.ZERO'), ('Rotation2d.kPi', 'Rotation2d.PI'),
                 ('Rotation2d.k180deg', 'Rotation2d.k180deg'),
                 ('Direction.kForward', 'Direction.FORWARD'), ('Direction.kReverse', 'Direction.REVERSE'),
                 ('DebounceType.kFalling', 'DebounceType.FALLING'), ('DebounceType.kRising', 'DebounceType.RISING'),
                 ('DebounceType.kBoth', 'DebounceType.BOTH'),
                 ('InterruptionBehavior.kCancelSelf', 'InterruptionBehavior.CANCEL_SELF'),
                 ('InterruptionBehavior.kCancelIncoming', 'InterruptionBehavior.CANCEL_INCOMING'),
                 ('getMeasuredChassisSpeeds', 'getMeasuredChassisVelocities'),
                 ('DriverStation.getAlliance()', 'MatchState.getAlliance()'),
                 ('Alliance.Red', 'Alliance.RED'), ('Alliance.Blue', 'Alliance.BLUE'),
                 ('Timer.getFPGATimestamp()', 'Timer.getTimestamp()'),
                 ('DriverStation.isAutonomous()', 'RobotState.isAutonomous()'),
                 ('DriverStation.isEnabled()', 'RobotState.isEnabled()'),
                 ('DriverStation.isDisabled()', 'RobotState.isDisabled()'),
                 ('DriverStation.isTeleop()', 'RobotState.isTeleop()'),
                 ('DriverStation.reportWarning(', 'DriverStationErrors.reportWarning('),
                 ('DriverStation.reportError(', 'DriverStationErrors.reportError('),
                 ('MathUtil.clamp(', 'Math.clamp('),
                 ('.getAngleRads()', '.getAngle()'), ('.getVelocityRadPerSec()', '.getVelocity()'),
                 ('CANBus.roboRIO()', 'new CANBus(CANPort.CAN_S0) /* was CANBus.roboRIO(); SystemCore has CAN_S0-S4 */')]:
        text = text.replace(a, b)
    adds = {'MatchState.': 'org.wpilib.driverstation.MatchState', 'RobotState.is': 'org.wpilib.driverstation.RobotState',
            'DriverStationErrors.': 'org.wpilib.driverstation.DriverStationErrors', 'CANPort.': 'org.wpilib.hardware.bus.CANPort',
            'Alliance.RED': 'org.wpilib.driverstation.Alliance', 'Alliance.BLUE': 'org.wpilib.driverstation.Alliance'}
    for use, cls in adds.items():
        if use in text and f'import {cls};' not in text:
            text = re.sub(r'^(package [\w.]+;\n)', rf'\1\nimport {cls};', text, count=1, flags=re.M)
    # ChassisSpeeds.fromFieldRelativeSpeeds(vx, vy, w, rot) -> new ChassisVelocities(vx, vy, w).toRobotRelative(rot)
    for old, new in [('ChassisVelocities.fromFieldRelativeSpeeds(', 'toRobotRelative'),
                     ('ChassisVelocities.fromRobotRelativeSpeeds(', 'toFieldRelative')]:
        out, i = '', 0
        while (k := text.find(old, i)) >= 0:
            args, end = split_args(text, k + len(old))
            args = [a.strip() for a in args]
            if len(args) == 4: speeds = f'new ChassisVelocities({args[0]}, {args[1]}, {args[2]})'; rot = args[3]
            else: speeds = f'({args[0]})'; rot = args[1]
            out += text[i:k] + f'{speeds}.{new}({rot})'
            i = end + 1
        text = out + text[i:]
    # Simulation and hardware API renames.
    text = re.sub(r'\bLinearSystemId\.createDCMotorSystem\(', 'Models.singleJointedArmFromPhysicalConstants(', text)
    text = text.replace('import org.wpilib.math.system.Models;\nimport org.wpilib.math.system.Models;', 'import org.wpilib.math.system.Models;')
    for a, b in [('.getAngularPositionRad()', '.getAngularPosition()'), ('.getAngularVelocityRadPerSec()', '.getAngularVelocity()'),
                 ('.getCurrentDrawAmps()', '.getCurrentDraw()'), ('DriverStation.isEStopped()', 'RobotState.isEStopped()'),
                 ('.withCANBusName(kCANBus.getName())', '.withNetwork(kCANBus)')]:
        text = text.replace(a, b)
    text = re.sub(r'\bColor\.k([A-Z]\w*)\b', lambda m: 'Color.' + re.sub(r'(?<!^)([A-Z])', r'_\1', m.group(1)).upper(), text)
    text = re.sub(r'\b(Translation2d|Translation3d|Pose2d|Pose3d|Rotation3d|Transform2d)\.kZero\b', r'\1.ZERO', text)
    units = 'Radian|Radians|RadiansPerSecond|RadiansPerSecondPerSecond|Meters|MetersPerSecond|MetersPerSecondPerSecond|Rotations|RotationsPerSecond|RotationsPerSecondPerSecond|Degrees|DegreesPerSecond|Seconds|Milliseconds|Volts|Amps|Inches|InchesPerSecond|Celsius'
    text = re.sub(rf'\.get\(\s*({units})\s*\)', r'.get().in(\1)', text)  # old LoggedTunableMeasure.get(unit)
    text = re.sub(r'registerSignals\(\s*([\w.]+)\.isNetworkFD\(\),', r'registerSignals(\1,', text)
    # pose.exp(twist) -> pose.plus(twist.exp())  (Twist2d.exp() with no argument is left alone)
    out, i = '', 0
    while (k := text.find('.exp(', i)) >= 0:
        if text[k + 5] == ')': out += text[i:k + 5]; i = k + 5; continue
        args, end = split_args(text, k + 5)
        out += text[i:k] + f'.plus(({args[0].strip()}).exp())'; i = end + 1
    text = out + text[i:]
    # WPILib 2027 gamepads name buttons by position. Only for XboxElite2Input variables (CommandGamepad).
    for var in re.findall(r'XboxElite2Input (\w+) =', text):
        for a, b in [('a', 'faceDown'), ('b', 'faceRight'), ('x', 'faceLeft'), ('y', 'faceUp'),
                     ('povUp', 'dpadUp'), ('povDown', 'dpadDown'), ('povLeft', 'dpadLeft'), ('povRight', 'dpadRight')]:
            text = re.sub(rf'(\b{var}\s*\.\s*){a}\(\)', rf'\g<1>{b}()', text)
    # 2027 CommandXboxController uses Xbox names: start -> menu, back -> view, POV -> D-pad.
    for var in re.findall(r'CommandXboxController (\w+) =', text):
        for a, b in [('start', 'menu'), ('back', 'view'), ('povUp', 'dpadUp'), ('povDown', 'dpadDown'),
                     ('povLeft', 'dpadLeft'), ('povRight', 'dpadRight')]:
            text = re.sub(rf'(\b{var}\s*\.\s*){a}\(\)', rf'\g<1>{b}()', text)
    text = text.replace('DriverStation.Alliance.', 'Alliance.')
    for use, cls in {'Rectangle2d': 'org.wpilib.math.shape.Rectangle2d', 'RobotState.isEStopped': 'org.wpilib.driverstation.RobotState'}.items():
        if use in text and f'import {cls};' not in text:
            text = re.sub(r'^(package [\w.]+;\n)', rf'\1\nimport {cls};', text, count=1, flags=re.M)
    # AdvantageKit 27: LoggedDashboardChooser -> LoggedNetworkChooser (add/addDefault).
    text = text.replace('LoggedDashboardChooser', 'LoggedNetworkChooser')
    text = re.sub(r'(\bautoChooser\w*)\.addDefaultOption\(', r'\1.addDefault(', text)
    text = re.sub(r'(\bautoChooser\w*)\.addOption\(', r'\1.add(', text)
    return text

def port_tunables(text):
    """Old GompeiLib LoggedTunableNumber/Measure + TunableUpdaterRegistry -> current GompeiLib."""
    text = re.sub(r'import edu\.wpi\.team190\.gompeilib\.core\.utility\.tunable\.(LoggedTunableNumber|LoggedTunableMeasure|TunableUpdaterRegistry);\n', '', text)
    # Builder arguments: withX(new LoggedTunable...("Prefix/Name", value)) -> withX(value), and
    # remember the prefix so the builder gets .withPrefix("Prefix").
    out, i = '', 0
    pat = re.compile(r'(\.with\w+\(\s*)new LoggedTunable(?:Number|Measure<>)\(')
    prefixes = {}
    while (m := pat.search(text, i)):
        args, end = split_args(text, m.end())
        path = args[0].strip().strip('"'); value = ','.join(args[1:]).strip()
        out += text[i:m.start()] + m.group(1) + value
        i = end + 1
        # "Drive/Teleoperated/Drive Kp" -> prefix "Drive/Teleoperated/Drive" (keep words before the
        # gain name so drive and turn gains don't share a prefix); "Climber/MaxVelocity" -> "Climber".
        head, _, last = path.rpartition('/')
        rest = re.sub(r'\s*(k[PIDSVAG]|K[pidsvagPIDSVAG])$', '', last).strip()
        prefixes[len(out)] = (f'{head}/{rest}' if head else rest) if rest != last and rest else (head or path)
    text = out + text[i:]
    # Insert .withPrefix(...) right after each `X.builder()` that preceded a rewritten argument.
    for pos in sorted(prefixes, reverse=True):
        b = text.rfind('.builder()', 0, pos)
        owner = re.search(r'(\w+)$', text[:b]).group(1) if b >= 0 else ''
        if b >= 0 and '.withPrefix(' not in text[b:pos] and (owner == 'Gains' or owner.endswith('Constraints')):
            text = text[:b + 10] + f'\n          .withPrefix("{prefixes[pos]}")' + text[b + 10:]
    # Standalone fields.
    text = re.sub(r'new LoggedTunableNumber\(', 'GompeiTunables.value(', text)
    text = re.sub(r'\bLoggedTunableNumber\b', 'Tunable<Double>', text)
    # TunableUpdaterRegistry.registerGains/Constraints(target, fn) -> target.onChange(fn)
    out, i = '', 0
    reg = re.compile(r'TunableUpdaterRegistry\.register(?:Gains|Constraints)\(')
    while (m := reg.search(text, i)):
        args, end = split_args(text, m.end())
        out += text[i:m.start()] + f'{args[0].strip()}.onChange({",".join(args[1:]).strip()})'
        i = end + 1
    text = out + text[i:]
    text = re.sub(r'\n\s*TunableUpdaterRegistry\.periodic\(\);', '', text)
    if 'Tunable<Double>' in text or 'GompeiTunables.' in text:
        text = re.sub(r'^(package [\w.]+;\n)', r'\1\nimport edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;\nimport org.wpilib.tunable.Tunable;', text, count=1, flags=re.M)
    text = text.replace('edu.wpi.team190.gompeilib.core.geometry.GeometryUtil', 'edu.wpi.team190.gompeilib.core.utility.GeometryUtil')
    return text

outp = Path(out) / 'src/main/java'
if outp.exists(): shutil.rmtree(outp)
for f in sorted(seen):
    rel = f.replace('frc/robot', 'first/robot', 1).replace('util/input/', 'util/CV2_input/')
    name = Path(f).name
    if '/util/' in f and name in sca_by_name:
        text = sca_by_name[name].read_text()
    elif name == 'FieldConstants.java':
        # Same 2026 field; the team's 2027 port uses org.wpilib.fields instead of AprilTag layouts.
        text = (Path(sca_repo) / 'src/main/java/first/robot/FieldConstants.java').read_text()
    else:
        text = port_tunables(rewrite(files[f]))
    # Javadoc links to 2026 classes by full name (e.g. {@link edu.wpi.first...SmartDashboard}, which
    # WPILib 2027 doesn't have): keep the class name, drop the dead link.
    text = re.sub(r'\{@link\s*(?:\n\s*\*\s*)?edu\.wpi\.first\.[\w.]*\.(\w+)\}', r'{@code \1}', text)
    if name == 'Robot.java':
        # Only this robot's container exists in the training project.
        for other in other_robots:
            text = re.sub(rf'import first\.robot\.subsystems\.{other}\.[\w.]+;\n', '', text)
            text = re.sub(rf'\n\s*case {other.upper()}, {other.upper()}_SIM -> [^\n]*', '', text)
    if name == 'RobotConfig.java':
        text = re.sub(r'ROBOT = RobotType\.(\w+);', f'ROBOT = RobotType.{robot.upper()}_SIM;', text)
    dest = outp / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(text)
# deploy files (PathPlanner paths, etc.)
d = Path(src_repo) / 'src/main/deploy'
if d.exists(): shutil.copytree(d, Path(out) / 'src/main/deploy', dirs_exist_ok=True)
# Autos: the training tracks use PathPlanner only. Every Choreo trajectory this robot's code loads
# becomes a PathPlanner path with the same route (choreo2pathplanner.py); then the Choreo folders go.
# port-fixes.patch rewrites the Java autos to follow them.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import choreo2pathplanner as c2p
java = '\n'.join(p.read_text() for p in outp.rglob('*.java'))
loaded = set(re.findall(r'Choreo\.loadTrajectory\("(\w+)"\)', java))
pathplanner_dir = Path(out) / 'src/main/deploy/pathplanner'
for choreo_dir in sorted((Path(out) / 'src/main/deploy').glob('*/choreo')):
    look = c2p.convert_dir(choreo_dir, pathplanner_dir, only=loaded, log=lambda line: None)
    if look:
        print(f'warning: converted paths that need a look: {", ".join(look)}', file=sys.stderr)
    shutil.rmtree(choreo_dir)
left = subprocess.run(['grep', '-rln', 'edu.wpi.first', str(outp)], capture_output=True, text=True).stdout.split()
print(f'{len(seen)} files -> {out}; {len(left)} still mention edu.wpi.first')

if reuse:
    # Files whose raw port is identical to another track's raw port get that track's hand-fixed
    # version (shared drive commands, shared subsystems, util, ...): fix once, use everywhere.
    other = Path(__file__).resolve().parent.parent / reuse
    other_robot = json.load(open(other / 'port.json'))['robot']
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, __file__, src_repo, sca_repo, other_robot, tmp], check=True, capture_output=True)
        n = 0
        for p in outp.rglob('*.java'):
            rel = p.relative_to(outp)
            raw_other, fixed_other = Path(tmp) / 'src/main/java' / rel, other / 'final-src/src/main/java' / rel
            if raw_other.exists() and fixed_other.exists() and raw_other.read_text() == p.read_text():
                p.write_text(fixed_other.read_text()); n += 1
            elif raw_other.exists() and not fixed_other.exists() and raw_other.read_text() == p.read_text():
                p.unlink(); n += 1  # the other track deleted it (e.g. util/Alert.java)
        for p in (other / 'final-src/src/main/java').rglob('*.java'):
            rel = p.relative_to(other / 'final-src/src/main/java')
            if not (Path(tmp) / 'src/main/java' / rel).exists() and '/util/' in str(rel) and not (outp / rel).exists():
                (outp / rel).write_text(p.read_text()); n += 1  # files the other track added (util)
        print(f'reused {n} hand-fixed files from {reuse}')

# Folders left empty (a robot's deploy folder once its Choreo folder is gone): drop them, so the
# port and final-src have the same folders.
for d in sorted((p for p in Path(out).rglob('*') if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
    if not any(d.iterdir()):
        d.rmdir()
