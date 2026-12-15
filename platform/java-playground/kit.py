"""Picks the WPILib classes the practice kit includes: kit.py <jars dir> <classes out> <sources out>.

Classes are copied out of WPILib's jars as they are. Geometry and feedforward classes hold a
serializer for logging (…Struct, …Proto) that needs far more of WPILib, so each of those is replaced
by an empty class of the same name.
"""
import os
import re
import shutil
import sys
import zipfile

JARS, OUT, GENERATED = sys.argv[1:]

# jar -> the classes to take (regexes on the path inside the jar)
TAKE = {
    "commandsv2": [r"org/wpilib/command2/[A-Z]\w*(\$.*)?\.class", r"org/wpilib/command2/button/(Trigger|RobotModeTriggers|InternalButton)(\$.*)?\.class"],
    "wpimath": [
        r"org/wpilib/math/controller/(PIDController|ProfiledPIDController|SimpleMotorFeedforward|ElevatorFeedforward|ArmFeedforward|BangBangController)(\$.*)?\.class",
        r"org/wpilib/math/trajectory/(TrapezoidProfile|ExponentialProfile)(\$.*)?\.class",
        r"org/wpilib/math/geometry/(Pose|Rotation|Translation|Transform|Twist)2d(\$.*)?\.class",
        r"org/wpilib/math/kinematics/Chassis(Speeds|Velocities)(\$.*)?\.class",
        r"org/wpilib/math/filter/(SlewRateLimiter|Debouncer|EdgeCounterFilter)(\$.*)?\.class",
        r"org/wpilib/math/interpolation/[^/]+\.class",
        r"org/wpilib/math/util/(Units|MathUtil|Nat|Num|Pair)(\$.*)?\.class",
        # Only so javac can read the geometry classes' signatures.
        r"org/wpilib/math/linalg/(Matrix|Vector|MatBuilder|VecBuilder)(\$.*)?\.class",
        r"org/wpilib/math/numbers/.*\.class",
        r"org/wpilib/math/geometry/(Pose|Rotation|Translation|Transform|Twist)3d(\$.*)?\.class",
        r"org/wpilib/math/geometry/(Quaternion|Rectangle2d|Ellipse2d)(\$.*)?\.class",
    ],
    "wpiunits": [r"org/wpilib/units/.*\.class"],
    "wpilibj": [r"org/wpilib/event/.*\.class", r"org/wpilib/system/Timer\.class"],
    "wpiutil": [r"org/wpilib/util/(ErrorMessages|Pair|WPISerializable)\.class", r"org/wpilib/util/function/.*\.class", r"org/wpilib/util/struct/Struct(Serializable)?\.class", r"org/wpilib/util/protobuf/Protobuf(Serializable)?\.class"],
    "telemetry": [r"org/wpilib/telemetry/Telemetry(Loggable|Table)\.class"],
    "tunables": [r"org/wpilib/tunable/(ComplexTunable|Tunable(Base|Config|Option|Table)?)(\$.*)?\.class"],
}



def swap_constant(data, old, new):
    """Renames a class in a class file's constant pool (a length-prefixed string)."""
    entry = lambda name: b"\x01" + len(name).to_bytes(2, "big") + name
    return data.replace(entry(old), entry(new))


shutil.rmtree(GENERATED, ignore_errors=True)
serializers = set()
for jar, patterns in TAKE.items():
    with zipfile.ZipFile(os.path.join(JARS, f"{jar}.jar")) as z:
        names = z.namelist()
        for pattern in patterns:
            found = [n for n in names if re.fullmatch(pattern, n)]
            if not found:
                sys.exit(f"kit.py: nothing in {jar}.jar matches {pattern} (renamed in this WPILib version?)")
            for name in found:
                data = z.read(name)
                serializers |= set(re.findall(rb"org/wpilib/\w+(?:/\w+)*/(?:struct|proto)/\w+(?:Struct|Proto)(?![\w$])", data))
                # The browser compiler crashes on weak references, like the WeakHashMap where
                # CommandScheduler keeps grouped commands. A snippet runs once and exits, so a map that never forgets is the same.
                data = swap_constant(data, b"java/util/WeakHashMap", b"java/util/HashMap")
                os.makedirs(os.path.join(OUT, os.path.dirname(name)), exist_ok=True)
                with open(os.path.join(OUT, name), "wb") as f:
                    f.write(data)

for s in sorted(x.decode() for x in serializers):
    package, name = s.rsplit("/", 1)
    os.makedirs(os.path.join(GENERATED, package), exist_ok=True)
    with open(os.path.join(GENERATED, f"{s}.java"), "w") as f:
        f.write(f"package {package.replace('/', '.')};\n\npublic final class {name} {{}}\n")
print(f"kit: {sum(len(f) for _, _, f in os.walk(OUT))} WPILib classes, {len(serializers)} serializers left out")
