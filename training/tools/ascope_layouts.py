"""Writes the per-lesson AdvantageScope layouts for the IDE's AdvantageScope pane.

    python3 training/tools/ascope_layouts.py <track> [<topics.txt>]

Writes training/<track>/ascope/<lesson id>.json for every lesson of the track (turnover,
doomspiral, poot, redundancy, stackup). With a topic list from
`node training/tools/sim-smoke.mjs <snapshot> --list '.'` (run on the track's final snapshot), it
also checks that every key a layout uses is published, with the type the layout expects, and
exits 1 if not. (Horse's layouts were made separately and are not written by this script.)
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
C = ["#2b66a2", "#e5b31b", "#af2437", "#80588e", "#e48b32", "#c0b487", "#858584", "#3b875a", "#d993aa", "#5f4528"]
USED = []  # (key, logType) of every source, for checking


def src(kind, key, log_type, options):
    USED.append((key, log_type))
    return {"type": kind, "logKey": key, "logType": log_type, "visible": True, "options": options}


def num(key, i, bold=False):
    o = {"color": C[i % len(C)]}
    if bold:
        o["size"] = "bold"
    return src("stepped", key, "Number", o)


def disc(key, kind, i):
    return src("stripes", key, kind, {"color": C[i % len(C)]})


def uuid(title):
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def graph(title, left, right=(), discrete=()):
    return {"type": 1, "title": title, "controller": {
        "leftSources": [num(k, i, i == 0) for i, k in enumerate(left)],
        "rightSources": [num(k, i + len(left)) for i, k in enumerate(right)],
        "discreteSources": [disc(k, t, i + 6) for i, (k, t) in enumerate(discrete)] or [disc("/DriverStation/Enabled", "Boolean", 6)],
        "leftLockedRange": None, "rightLockedRange": None,
        "leftUnitConversion": {"autoTarget": None, "preset": None},
        "rightUnitConversion": {"autoTarget": None, "preset": None},
        "leftFilter": 0, "rightFilter": 0, "showRobotMode": False},
        "controllerUUID": uuid(title), "renderer": None, "controlsHeight": 200}


def ghost(key, color="#00ff00"):
    return src("ghost", key, "Pose2d", {"color": color, "fadeOut": "off"})


def path(key, color="#ff8c00"):
    return src("trajectory", key, "Pose2d[]", {"color": color, "size": "normal"})


def layout(sidebar, *tabs):
    docs = {"type": 0, "title": "", "controller": None, "controllerUUID": "docs", "renderer": "/", "controlsHeight": 0}
    return {"version": "27.0.0-beta-1", "hubs": [{"x": 0, "y": 0, "width": 1100, "height": 650, "state": {
        "sidebar": {"width": 300, "expanded": list(sidebar)}, "tabs": {"selected": 1, "tabs": [docs, *tabs]}}}], "satellites": []}


ENABLED = ("/DriverStation/Enabled", "Boolean")
MODE = ("/DriverStation/RobotMode", "String")
M0 = "/Drive/Module0/"
MEASURED = "/RealOutputs/SwerveStates/Measured"
SETPOINTS = "/RealOutputs/SwerveStates/Setpoints"
CHASSIS_MEASURED = "/RealOutputs/SwerveChassisVelocities/Measured"
CHASSIS_SETPOINTS = "/RealOutputs/SwerveChassisVelocities/Setpoints"
YAW_RATE = "/Drive/Gyro/YawVelocityRadPerSec"


class Robot:
    """The keys that differ between robots, and the tab builders that use them."""

    def __init__(self, pose, joystick=None, joystick_parts=(), chooser=None):
        self.pose = pose
        self.chooser = chooser  # the auto chooser's AdvantageKit key, if it has one
        self.joystick = joystick  # a ChassisVelocities key, or None
        self.joystick_parts = joystick_parts  # x, y, theta Number keys when there's no struct

    def picked(self):
        """Enabled, the robot mode, and (where it's logged) the auto picked on the chooser."""
        return [ENABLED, MODE] + ([(self.chooser, "String")] if self.chooser else [])

    def robot(self):
        return src("robot", self.pose, "Pose2d", {"bumpers": ""})

    def field(self, title, *extra):
        modules = src("swerveModuleVelocities", MEASURED, "SwerveModuleVelocity[]", {"color": "#ff0000", "arrangement": "0,1,2,3"})
        return {"type": 2, "title": title, "controller": {"sources": [self.robot(), modules, *extra], "field": "", "orientation": 0, "size": "large"},
                "controllerUUID": uuid(title), "renderer": None, "controlsHeight": 200}

    def swerve(self, title, velocities=CHASSIS_MEASURED, modules=MEASURED):
        return {"type": 9, "title": title, "controller": {"sources": [
            src("moduleVelocities", modules, "SwerveModuleVelocity[]", {"color": "#ff0000", "arrangement": "0,1,2,3"}),
            src("robotVelocities", velocities, "ChassisVelocities", {"color": "#00ff00"}),
            src("rotation", "/Drive/Gyro/YawPosition", "Rotation2d", {})],
            "maxSpeed": 5, "sizeX": 0.87, "sizeY": 0.82, "orientation": 0},
            "controllerUUID": uuid(title), "renderer": None, "controlsHeight": 200}

    def sticks(self, title="Stick to speed"):
        """What the joystick asked for: the chassis speeds it made, as a swerve view or a graph."""
        if self.joystick:
            return self.swerve(title, self.joystick, SETPOINTS)
        return graph(title, list(self.joystick_parts), discrete=[ENABLED])

    def skeleton(self):
        return {
            "robot-mode": layout(["/SystemStats"], graph("Readings", ["/SystemStats/BatteryVoltage"], discrete=[ENABLED])),
            "logging": layout(["/RealOutputs", "/RealOutputs/Logger", "/RealOutputs/Logger/DataReceivers"],
                              graph("Receivers", ["/RealOutputs/Logger/DataReceivers/NT4PublisherMS", "/RealOutputs/LoggedRobot/LogPeriodicMS"], discrete=[ENABLED])),
            "robot-periodic": layout(["/RealOutputs", "/RealOutputs/LoggedRobot"],
                                     graph("Loop", ["/RealOutputs/LoggedRobot/FullCycleMS", "/RealOutputs/LoggedRobot/UserCodeMS", "/RealOutputs/LoggedRobot/LogPeriodicMS", "/RealOutputs/LoggedRobot/GCTimeMS"], discrete=[ENABLED])),
            "auto-teleop": layout(["/DriverStation", "/NetworkInputs"], graph("Auto and teleop", [], discrete=self.picked())),
            "drive-gains": layout(["/Drive", "/Drive/Module0"], graph("Wheel speed", [M0 + "DriveVelocitySetpointRadiansPerSecond", M0 + "DriveVelocityRadiansPerSecond"], [M0 + "DriveAppliedVolts"])),
            "bumpers": layout(["/RealOutputs/RobotState/Pose Data"], self.field("Bumpers")),
            "odometry": layout(["/RealOutputs/RobotState/Pose Data"], self.field("Odometry"), graph("Wheels", [M0 + "DrivePositionRadians"], [M0 + "DriveVelocityRadiansPerSecond"])),
            "sim-drive": layout(["/Drive", "/Drive/Module0"], self.swerve("Modules"), graph("Front left", [M0 + "DrivePositionRadians", M0 + "DriveVelocityRadiansPerSecond"])),
            "real-drive": layout(["/Drive", "/Drive/Gyro"], graph("Connected", [YAW_RATE], discrete=[("/Drive/Gyro/Connected", "Boolean"), (M0 + "DriveConnected", "Boolean"), (M0 + "TurnConnected", "Boolean")])),
            "sticks": layout(["/RealOutputs/Drive"], self.sticks(), self.field("Field")),
            "field-sticks": layout(["/RealOutputs/Drive"], self.field("Field"), self.sticks("Asked for")),
            "turning": layout(["/Drive/Gyro"], self.field("Field"), graph("Turning", [YAW_RATE])),
            "drive": layout(["/RealOutputs/RobotState/Pose Data"], self.field("Drive"), self.swerve("Modules")),
        }


# ---------------------------------------------------------------- 2026: Turnover and DoomSpiral

def rot(key):
    """A Rotation2d key, graphed as its angle in radians."""
    return key + "/value"


INTAKE_STATE = [("/RealOutputs/Intake/Intake State", "String"), ("/RealOutputs/Intake/Linkage/State", "String"), ("/RealOutputs/Intake/At Stow", "Boolean")]
LINKAGE = ["/RealOutputs/Intake/Linkage/Position Goal", "/Intake/Linkage/Position"]
INTAKE_ROLLER = ["/RealOutputs/Intake/Roller/Voltage Goal"]
FLY = ["/RealOutputs/Shooter/Flywheel/Velocity Goal", "/Shooter/Flywheel/Velocity"]
HOOD = [rot("/Shooter/Hood/PositionGoal"), rot("/Shooter/Hood/Position")]
HOOD_STATE = [("/RealOutputs/Shooter/Hood/State", "String"), ("/RealOutputs/Shooter/Hood/At Position Goal", "Boolean")]
FLY_STATE = [("/RealOutputs/Shooter/Flywheel/State", "String"), ("/RealOutputs/Shooter/Flywheel/At Velocity Goal", "Boolean")]
DIST = "/RealOutputs/RobotState/Pose Data/Distance To Hub"


def intake_2026(r, sidebar="/RealOutputs/Intake", first="linkage"):
    tabs = [graph("Linkage", LINKAGE, ["/Intake/Linkage/AppliedVolts"], INTAKE_STATE),
            graph("Roller", INTAKE_ROLLER, ["/Intake/Roller/Velocity"], INTAKE_STATE)]
    if first == "roller":
        tabs.reverse()
    return layout([sidebar], *tabs)


def turnover():
    r = Robot("/RealOutputs/RobotState/Pose Data/Global Pose", "/RealOutputs/Drive/JoystickDrive/chassisSpeeds", chooser="/NetworkInputs/Autonomous Modes")
    s = r.skeleton()
    AIM = ghost("/RealOutputs/RobotState/Pose Data/Aiming Location")
    HOPPER = ["/RealOutputs/Hopper/Roller Floor/Voltage Goal", "/RealOutputs/Hopper/Roller Side/Voltage Goal", "/RealOutputs/Hopper/Roller Tunnel/Voltage Goal"]
    HOPPER_SPEED = ["/Hopper/Roller Floor/Velocity", "/Hopper/Roller Side/Velocity", "/Hopper/Roller Tunnel/Velocity"]
    SHOOTER = [("/RealOutputs/Shooter/Goal", "String"), ("/RealOutputs/Shooter/Flywheel Ready", "Boolean"), ("/RealOutputs/Shooter/Hood At Goal", "Boolean"), ("/RealOutputs/Shooter/Turret At Goal", "Boolean")]
    TURRET = ["/Shooter/Turret/PositionGoal", "/Shooter/Turret/Angle"]
    TURRET_STATE = [("/RealOutputs/Shooter/Turret/State", "String"), ("/RealOutputs/Shooter/Turret/Out Of Range", "Boolean"), ("/RealOutputs/Shooter/Turret/At Goal", "Boolean")]
    hopper = lambda title="Hopper": graph(title, HOPPER, HOPPER_SPEED, [("/RealOutputs/Hopper/Roller Floor/At Voltage Goal", "Boolean")])
    turret = lambda: graph("Turret", TURRET, ["/Shooter/Turret/Velocity"], TURRET_STATE)
    aim_field = lambda title="Aim": r.field(title, AIM)
    shooter = lambda: [graph("Flywheel", FLY, discrete=SHOOTER), graph("Hood", HOOD, discrete=SHOOTER)]
    auto = lambda: r.field("Auto", path("/RealOutputs/Auto/PathPlanner/Path"), ghost("/RealOutputs/Auto/PathPlanner/Target", "#ff8c00"), AIM)
    L = {
        "shared-robot-mode": s["robot-mode"], "shared-logging": s["logging"], "shared-robot-periodic": s["robot-periodic"],
        "shared-auto-teleop": s["auto-teleop"], "drive-gains": s["drive-gains"], "bumpers": s["bumpers"],
        "robotstate-update": s["odometry"], "odometry": s["odometry"], "sim-drive": s["sim-drive"], "real-drive": s["real-drive"],
        "shared-deadband": s["sticks"], "shared-field-velocities": s["sticks"], "shared-robot-relative": s["field-sticks"],
        "shared-drive-overrides": s["field-sticks"], "shared-align-calculate": s["turning"], "default-command": s["drive"],
        "bindings-cardinal": s["turning"], "shared-reset-heading": s["turning"], "bindings-driver-basics": s["drive"],
        "shared-fourbar-periodic": intake_2026(r), "shared-fourbar-coupler-angle": intake_2026(r), "shared-fourbar-joints": intake_2026(r),
        "shared-fourbar-mechanism": intake_2026(r), "shared-intake-roller-states": intake_2026(r, first="roller"),
        "shared-intake-deploy-stow": intake_2026(r), "shared-intake-collect": intake_2026(r, first="roller"),
        "shared-intake-at-goal": intake_2026(r), "shared-intake-agitate": intake_2026(r), "intake-wiring": intake_2026(r, "/Intake"),
        "clopper-periodic": layout(["/RealOutputs/Hopper"], hopper()), "clopper-side-rollers": layout(["/RealOutputs/Hopper"], hopper()),
        "clopper-jam-detect": layout(["/Hopper"], graph("Jams", ["/Hopper/Roller Side/Velocity"], ["/RealOutputs/Hopper/Roller Side/Voltage Goal"])),
        "clopper-set-voltage": layout(["/RealOutputs/Hopper"], hopper()), "clopper-feed": layout(["/RealOutputs/Hopper"], hopper("Feed")),
        "clopper-override": layout(["/RealOutputs/Hopper"], hopper()), "clopper-wiring": layout(["/Hopper"], hopper()),
        "shared-turret-angle-to-goal": layout(["/Shooter/Turret"], aim_field(), turret()),
        "shared-turret-closest": layout(["/Shooter/Turret"], turret(), aim_field()),
        "shared-turret-auto-aim": layout(["/Shooter/Turret"], aim_field(), turret()),
        "shared-turret-out-of-range": layout(["/RealOutputs/Shooter/Turret"], turret(), aim_field()),
        "shared-turret-wrap-detect": layout(["/RealOutputs/Shooter/Turret"], turret()),
        "shared-turret-unwrap": layout(["/RealOutputs/Shooter/Turret"], turret()),
        "shared-turret-feedforward": layout(["/Shooter/Turret"], graph("Turret", TURRET, ["/Shooter/Turret/AppliedVoltage"], TURRET_STATE), aim_field()),
        "shared-turret-crt": layout(["/Shooter/Turret"], graph("Encoders", [rot("/RealOutputs/Shooter/Turret/CRT Angle"), rot("/Shooter/Turret/Encoder1Position"), rot("/Shooter/Turret/Encoder2Position")], discrete=TURRET_STATE)),
        "shared-hood-goals": layout(["/RealOutputs/Shooter/Hood"], graph("Hood", HOOD, discrete=HOOD_STATE)),
        "shared-hood-periodic": layout(["/RealOutputs/Shooter/Hood"], graph("Hood", HOOD, ["/Shooter/Hood/AppliedVolts"], HOOD_STATE)),
        "shared-hood-sim": layout(["/Shooter/Hood"], graph("Hood", HOOD, ["/Shooter/Hood/Velocity"], HOOD_STATE)),
        "shared-hood-zero": layout(["/Shooter/Hood"], graph("Hood", HOOD, ["/Shooter/Hood/TorqueCurrent"], HOOD_STATE)),
        "robotstate-distance": layout(["/RealOutputs/RobotState/Pose Data"], aim_field("Distance"), graph("Distance", [DIST, "/RealOutputs/RobotState/Pose Data/Distance To Feed"])),
        "robotstate-alliance-zone": layout(["/RealOutputs/RobotState"], r.field("Zones", path("/RealOutputs/RobotState/Alliance Zone", "#2b66a2"), path("/RealOutputs/RobotState/No Feed Zone", "#af2437")), graph("Zone", [], discrete=[("/RealOutputs/RobotState/Shooting/In Alliance Zone", "Boolean")])),
        "robotstate-hub-zone-pose": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Zones", ghost("/RealOutputs/RobotState/Pose Data/Hub Zone Pose", "#00ffff"), ghost("/RealOutputs/RobotState/Pose Data/Tower Zone Pose", "#ff00ff"))),
        "robotstate-feed-target": layout(["/RealOutputs/RobotState"], r.field("Feed", ghost("/RealOutputs/RobotState/Feed Translation", "#ffff00"), AIM)),
        "drive-aim-error": layout(["/Drive/Gyro"], aim_field(), graph("Turning", [YAW_RATE])),
        "robotstate-shot-tables": layout(["/RealOutputs/RobotState"], graph("Shot", [DIST], ["/RealOutputs/RobotState/Shooter/Score Velocity", rot("/RealOutputs/RobotState/Hood/Score Angle")]), aim_field()),
        "shotcalc-moving": layout(["/RealOutputs/RobotState/Shooting"], r.field("Moving shot", AIM, ghost("/RealOutputs/RobotState/Pose Data/Lookahead Pose", "#ffff00")), graph("Valid", [DIST], discrete=[("/RealOutputs/RobotState/Shooting/Shot Parameters/Valid", "Boolean")])),
        "shotcalc-lookahead": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Lookahead", AIM, ghost("/RealOutputs/RobotState/Pose Data/Lookahead Pose", "#ffff00"))),
        "shotcalc-smoothing": layout(["/RealOutputs/RobotState"], graph("Shot", ["/RealOutputs/RobotState/Shooter/Score Velocity"], [rot("/RealOutputs/RobotState/Hood/Score Angle")])),
        "shotcalc-turret-velocity": layout(["/RealOutputs/RobotState/Shooting"], graph("Turret velocity", ["/RealOutputs/RobotState/Shooting/Shot Parameters/Turret Velocity", "/Shooter/Turret/Velocity"], discrete=TURRET_STATE)),
        "robotstate-shot-results": layout(["/RealOutputs/RobotState"], graph("Shot", ["/RealOutputs/RobotState/Shooter/Score Velocity"], [rot("/RealOutputs/RobotState/Hood/Score Angle")], [("/RealOutputs/RobotState/Shooting/Shot Parameters/Valid", "Boolean")]), aim_field()),
        "robotstate-hood-tuck": layout(["/RealOutputs/RobotState"], r.field("Trenches", ghost("/RealOutputs/RobotState/Pose Data/Hood Tuck Lookahead Pose", "#ffff00"), path("/RealOutputs/RobotState/Trench Zones/Left Blue Trench", "#2b66a2"), path("/RealOutputs/RobotState/Trench Zones/Right Blue Trench", "#2b66a2"), path("/RealOutputs/RobotState/Trench Zones/Left Red Trench", "#af2437"), path("/RealOutputs/RobotState/Trench Zones/Right Red Trench", "#af2437")), graph("Tuck", [], discrete=[("/RealOutputs/RobotState/Shooting/Should Hood Tuck", "Boolean")])),
        "robotstate-prohibit-shot": layout(["/RealOutputs/RobotState/Shooting"], r.field("Zones", path("/RealOutputs/RobotState/Tower Zones/Blue Tower Zone", "#2b66a2"), path("/RealOutputs/RobotState/Tower Zones/Red Tower Zone", "#af2437")), graph("Prohibit", [], discrete=[("/RealOutputs/RobotState/Shooting/Prohibit Shot", "Boolean")])),
    }
    for lesson in ["shooter-safety", "shooter-stow", "shooter-score", "shooter-feed", "shooter-fixed-shot", "shooter-overrides", "shooter-goals", "shooter-at-goal"]:
        L[lesson] = layout(["/RealOutputs/Shooter"], *shooter(), turret())
    L["shooter-wiring"] = layout(["/Shooter"], *shooter(), turret())
    for lesson in ["composite-hold", "composite-run-hopper", "composite-score-or-feed", "composite-fixed-shot", "composite-hold-and-intake"]:
        L[lesson] = layout(["/RealOutputs/Shooter"], graph("Shoot", FLY, HOPPER[:1], SHOOTER), aim_field())
    L.update({
        "bindings-driver-shoot": layout(["/DriverStation/Joystick0"], graph("Shoot", FLY, HOPPER[:1], SHOOTER), aim_field()),
        "bindings-fixed-shots": layout(["/RealOutputs/Shooter"], *shooter()),
        "bindings-driver-intake": intake_2026(r, "/DriverStation/Joystick0"),
        "bindings-unjam": layout(["/RealOutputs/Hopper"], hopper("Unjam"), graph("Intake", INTAKE_ROLLER, discrete=INTAKE_STATE)),
        "bindings-operator-intake-position": intake_2026(r, "/DriverStation/Joystick1"),
        "bindings-operator-intake-manual": intake_2026(r, "/DriverStation/Joystick1"),
        "bindings-operator-clopper-override": layout(["/DriverStation/Joystick1"], hopper()),
        "bindings-operator-clopper-tuning": layout(["/RealOutputs/Hopper"], graph("Nudges", HOPPER, ["/RealOutputs/Hopper/Roller Floor/Voltage Offset"])),
        "bindings-operator-shoot": layout(["/DriverStation/Joystick1"], graph("Shoot", FLY, HOPPER[:1], SHOOTER), aim_field()),
        "bindings-operator-shooter-tuning": layout(["/RealOutputs/Shooter"], graph("Nudges", FLY, ["/RealOutputs/Shooter/Flywheel/Velocity Offset", "/RealOutputs/Shooter/Hood/Position Offset"], SHOOTER)),
        "bindings-operator-turret": layout(["/RealOutputs/Shooter"], turret(), graph("Goal", [], discrete=SHOOTER[:1] + [("/RealOutputs/Shooter/Static Turret", "Boolean")])),
        "vision-wiring": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Pose")),
        "robotstate-vision": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Pose"), graph("Spin", [YAW_RATE])),
    })
    for lesson in ["autos-named-score", "autos-named-agitate", "autos-named-intake", "autos-half", "autos-depot", "autos-op", "autos-feed", "autos-path-correction"]:
        L[lesson] = layout(["/RealOutputs/Auto"], auto(), graph("Shot", FLY, HOPPER[:1], SHOOTER[:1] + INTAKE_STATE[:1]))
    L["autos-chooser"] = layout(["/NetworkInputs"], auto(), graph("Chooser", [], discrete=r.picked()))
    return L


def doomspiral():
    r = Robot("/RealOutputs/RobotState/Pose Data/Global Pose", "/RealOutputs/Drive/JoystickDrive/chassisSpeeds")
    s = r.skeleton()
    HUB = ghost("/RealOutputs/RobotState/Pose Data/Hub Translation")
    SPIN = ["/RealOutputs/Spindexer/Voltage Goal", "/RealOutputs/Spindexer/RollerKicker/Voltage Goal", "/RealOutputs/Spindexer/RollerFeeder/Voltage Goal"]
    SPIN_SPEED = ["/Spindexer/Velocity", "/Spindexer/RollerKicker/Velocity", "/Spindexer/RollerFeeder/Velocity"]
    SHOOTER = [("/RealOutputs/Shooter/Flywheel/State", "String"), ("/RealOutputs/Shooter/Flywheel/At Velocity Goal", "Boolean"), ("/RealOutputs/Shooter/Hood/At Position Goal", "Boolean")]
    CLIMB = [rot("/RealOutputs/Climber/Goal"), rot("/Climber/Arms1/Position")]
    CLIMB_STATE = [("/RealOutputs/Climber/State", "String"), ("/RealOutputs/Climber/At Goal Real", "Boolean"), ("/RealOutputs/Climber/isClimbed", "Boolean")]
    spin = lambda title="Spindexer": graph(title, SPIN, SPIN_SPEED)
    shooter = lambda: [graph("Flywheel", FLY, discrete=SHOOTER), graph("Hood", HOOD, discrete=HOOD_STATE)]
    hub_field = lambda title="Aim": r.field(title, HUB)
    climber = lambda: graph("Climber", CLIMB, ["/Climber/Arms1/Velocity"], CLIMB_STATE)
    shoot = lambda: graph("Shoot", FLY, SPIN[:1], SHOOTER)
    L = {
        "shared-robot-mode": s["robot-mode"], "shared-logging": s["logging"], "shared-robot-periodic": s["robot-periodic"],
        "shared-auto-teleop": s["auto-teleop"], "drive-gains": s["drive-gains"], "bumpers": s["bumpers"],
        "robotstate-update": s["odometry"], "odometry": s["odometry"], "sim-drive": s["sim-drive"], "real-drive": s["real-drive"],
        "shared-deadband": s["sticks"], "shared-field-velocities": s["sticks"], "shared-robot-relative": s["field-sticks"],
        "shared-drive-overrides": s["field-sticks"], "shared-align-calculate": s["turning"], "default-command": s["drive"],
        "bindings-cardinal": s["turning"], "shared-reset-heading": s["turning"], "bindings-driver-basics": s["drive"],
        "shared-fourbar-periodic": intake_2026(r), "shared-fourbar-coupler-angle": intake_2026(r), "shared-fourbar-joints": intake_2026(r),
        "shared-fourbar-mechanism": intake_2026(r), "shared-intake-roller-states": intake_2026(r, first="roller"),
        "shared-intake-deploy-stow": intake_2026(r), "shared-intake-collect": intake_2026(r, first="roller"),
        "shared-intake-at-goal": intake_2026(r), "shared-intake-agitate": intake_2026(r), "intake-wiring": intake_2026(r, "/Intake"),
        "spindexer-periodic": layout(["/RealOutputs/Spindexer"], spin()), "spindexer-commands": layout(["/RealOutputs/Spindexer"], spin()),
        "spindexer-agitate": layout(["/RealOutputs/Spindexer"], spin("Agitate")),
        "spindexer-sim": layout(["/Spindexer"], graph("Spindexer", ["/Spindexer/Velocity"], ["/Spindexer/AppliedVolts"])),
        "spindexer-wiring": layout(["/Spindexer"], spin()),
        "shared-hood-goals": layout(["/RealOutputs/Shooter/Hood"], graph("Hood", HOOD, discrete=HOOD_STATE)),
        "shared-hood-periodic": layout(["/RealOutputs/Shooter/Hood"], graph("Hood", HOOD, ["/Shooter/Hood/AppliedVolts"], HOOD_STATE)),
        "shared-hood-sim": layout(["/Shooter/Hood"], graph("Hood", HOOD, ["/Shooter/Hood/Velocity"], HOOD_STATE)),
        "shared-hood-zero": layout(["/Shooter/Hood"], graph("Hood", HOOD, ["/Shooter/Hood/TorqueCurrent"], HOOD_STATE)),
        "shooter-hood-goal": layout(["/RealOutputs/Shooter/Hood"], graph("Hood", HOOD, discrete=HOOD_STATE)),
        "shooter-goals": layout(["/RealOutputs/Shooter"], *shooter()),
        "shooter-at-goal": layout(["/RealOutputs/Shooter"], *shooter()),
        "shooter-leds": layout(["/RealOutputs/Leds"], graph("LEDs", FLY, discrete=[("/RealOutputs/Leds/Animation Type", "String")] + SHOOTER[1:])),
        "shooter-wiring": layout(["/Shooter"], *shooter()),
        "robotstate-distance": layout(["/RealOutputs/RobotState/Pose Data"], hub_field("Distance"), graph("Distance", [DIST])),
        "robotstate-hub-zone-pose": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Zones", ghost("/RealOutputs/RobotState/Pose Data/Hub Zone Pose", "#00ffff"), ghost("/RealOutputs/RobotState/Pose Data/Tower Zone Pose", "#ff00ff"))),
        "robotstate-hub-angle": layout(["/RealOutputs/RobotState/Pose Data"], hub_field(), graph("Heading", [rot("/Drive/Gyro/YawPosition")], [YAW_RATE])),
        "robotstate-shot-tables": layout(["/RealOutputs/RobotState"], graph("Shot", [DIST], [FLY[0], HOOD[0]]), hub_field()),
        "robotstate-table-lookups": layout(["/RealOutputs/RobotState"], graph("Lookups", [DIST], ["/RealOutputs/RobotState/Shooter/Feed Velocity", rot("/RealOutputs/RobotState/Hood/Feed Angle")]), hub_field()),
        "drive-aim-at-hub": layout(["/Drive/Gyro"], hub_field(), graph("Turning", [YAW_RATE])),
        "composite-feed": layout(["/RealOutputs/Spindexer"], shoot(), spin()),
        "composite-score": layout(["/RealOutputs/Shooter"], shoot(), hub_field()),
        "composite-stop": layout(["/RealOutputs/Shooter"], shoot()),
        "composite-fixed-shot": layout(["/RealOutputs/Shooter"], shoot(), shooter()[1]),
        "shared-climber-goal": layout(["/RealOutputs/Climber"], climber()),
        "shared-climber-at-goal": layout(["/RealOutputs/Climber"], climber()),
        "shared-climber-presets": layout(["/RealOutputs/Climber"], climber()),
        "climber-wiring": layout(["/Climber"], climber()),
        "composite-climber": layout(["/RealOutputs/Climber"], climber(), r.field("Tower", ghost("/RealOutputs/RobotState/Pose Data/Tower Zone Pose", "#ff00ff"))),
        "bindings-driver-shoot": layout(["/DriverStation/Joystick0"], shoot(), hub_field()),
        "bindings-fixed-shots": layout(["/RealOutputs/Shooter"], *shooter()),
        "bindings-driver-climb": layout(["/DriverStation/Joystick0"], climber()),
        "bindings-operator-intake": intake_2026(r, "/DriverStation/Joystick1"),
        "bindings-operator-spindexer": layout(["/DriverStation/Joystick1"], spin()),
        "bindings-operator-shooter-tuning": layout(["/RealOutputs/Shooter"], graph("Nudges", FLY, ["/RealOutputs/Shooter/Flywheel/Velocity Offset", "/RealOutputs/Shooter/Hood/Position Offset"], SHOOTER)),
        "bindings-operator-climber": layout(["/DriverStation/Joystick1"], climber()),
        "bindings-operator-misc": layout(["/DriverStation/Joystick1"], r.field("Field"), graph("Heading", [rot("/Drive/Gyro/YawPosition")])),
        "vision-wiring": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Pose")),
        "robotstate-vision": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Pose"), graph("Spin", [YAW_RATE])),
        "autos-chooser": layout(["/NetworkInputs"], hub_field("Auto"), graph("Chooser", [], discrete=r.picked())),
    }
    for lesson in ["autos-depot", "autos-trench-simple", "autos-trench-anti-bucks", "autos-crosses"]:
        L[lesson] = layout(["/RealOutputs/RobotState"], hub_field("Auto"), shoot())
    L["autos-climb"] = layout(["/RealOutputs/Climber"], hub_field("Auto"), climber())
    return L


# ---------------------------------------------------------------- 2025: Poot, Redundancy, StackUp

POSE_DATA = "/RealOutputs/RobotState/Pose Data/"
REEF_DATA = "/RealOutputs/RobotState/Reef Data/"
ELEVATOR = ["/RealOutputs/Elevator/Extension0/Position Goal", "/Elevator/Extension0/Position"]
ELEVATOR_STATE = [("/RealOutputs/Elevator/Position", "String"), ("/RealOutputs/Elevator/At Goal", "Boolean")]
SS_STATE = [("/RealOutputs/Superstructure/Goal", "String"), ("/RealOutputs/Superstructure/Previous State", "String"), ("/RealOutputs/Superstructure/Current State", "String"), ("/RealOutputs/Superstructure/Next State", "String")]
CORAL = lambda: ghost(REEF_DATA + "Coral/Coral Setpoint", "#ffff00")
ALGAE = lambda: ghost(REEF_DATA + "Algae/Algae Setpoint", "#00ffff")
TAG = REEF_DATA + "Closest Reef April Tag"
REEF_STATE = [("/RealOutputs/RobotState/Operator Input Data/Reef Post", "String"), ("/RealOutputs/RobotState/Operator Input Data/Reef Height", "String")]
CLIMBER_RS = ["/Climber/PositionRadians"]  # Redundancy and StackUp share a climber
CLIMBER_RS_STATE = [("/RealOutputs/Climber/Ready", "Boolean"), ("/Climber/RedundantSwitchOne", "Boolean"), ("/Climber/RedundantSwitchTwo", "Boolean"), ("/RealOutputs/Climber/isClimbed", "Boolean")]
FUNNEL = [rot("/RealOutputs/Funnel/Arms0/Position Goal"), rot("/Funnel/Arms0/Position")]
FUNNEL_STATE = [("/RealOutputs/Funnel/ClapDaddy Goal", "String"), ("/Funnel/Sensors/HasCoral", "Boolean")]


def reef_common(r, elevator_extra=()):
    """The lessons the three 2025 robots share, through the elevator and the align lessons."""
    s = r.skeleton()
    reef_field = lambda title="Reef": r.field(title, ghost(POSE_DATA + "Odometry Pose", "#858584"), ghost(REEF_DATA + "Reef Pose", "#00ff00"), CORAL())
    elevator = lambda: graph("Elevator", ELEVATOR, list(elevator_extra) or ["/Elevator/Extension0/Velocity"], ELEVATOR_STATE)
    align = lambda: layout([REEF_DATA + "Coral"], reef_field("Align"), graph("Error", [REEF_DATA + "Coral/Coral Setpoint Error"], [YAW_RATE], [(REEF_DATA + "Coral/At Coral Setpoint", "Boolean")]))
    return {
        "reef-robot-mode": s["robot-mode"], "reef-logging": s["logging"], "reef-robot-periodic": s["robot-periodic"],
        "reef-auto-teleop": s["auto-teleop"], "reef-drive-gains": s["drive-gains"], "reef-bumpers": s["bumpers"],
        "reef-deadband": s["sticks"], "reef-square-inputs": s["sticks"], "reef-max-speed": s["sticks"],
        "reef-rotation-modes": s["turning"], "reef-field-relative": s["field-sticks"],
        "reef-path-follow": layout(["/RealOutputs/RobotState/Pose Data"], r.field("Path"), r.swerve("Modules")),
        "reef-localizers": layout(["/RealOutputs/RobotState/Pose Data"], reef_field("Localizers")),
        "reef-reset-pose": layout(["/RealOutputs/RobotState/Pose Data"], reef_field("Poses")),
        "reef-vision-measurements": layout(["/RealOutputs/RobotState/Pose Data"], reef_field("Poses"), graph("Spin", [YAW_RATE])),
        "reef-closest-tag": layout([REEF_DATA], reef_field(), graph("Tag", [TAG], discrete=REEF_STATE)),
        "reef-toggle-post": layout(["/RealOutputs/RobotState/Operator Input Data"], reef_field(), graph("Post", [TAG], discrete=REEF_STATE)),
        "reef-limelights": layout(["/RealOutputs/RobotState/Pose Data"], reef_field("Poses")),
        "reef-elevator-gearing": layout(["/Elevator"], elevator()),
        "reef-elevator-periodic": layout(["/RealOutputs/Elevator"], elevator()),
        "reef-elevator-reef-height": layout(["/RealOutputs/Elevator"], elevator()),
        "reef-elevator-at-goal": layout(["/RealOutputs/Elevator"], elevator()),
        "reef-align-error": align(), "reef-align-pid": align(), "reef-align-rotate-back": align(), "reef-align-bug": align(),
        "_reef_field": reef_field, "_elevator": elevator,
    }


def superstructure(r, elevator, *extra):
    return {lesson: layout(["/RealOutputs/Superstructure"], graph("States", ELEVATOR, discrete=SS_STATE), *extra)
            for lesson in ["reef-ss-pose-command", "reef-ss-action", "reef-ss-edge-command", "reef-ss-edge-allowed", "reef-ss-bfs",
                           "reef-ss-run-goal", "reef-ss-step", "reef-ss-run-action", "reef-ss-set-goal"]}


def climber_rs():
    c = lambda: layout(["/Climber", "/RealOutputs/Climber"], graph("Climber", CLIMBER_RS, ["/Climber/AppliedVolts"], CLIMBER_RS_STATE))
    return {"reef-climber-ready": c(), "reef-climber-release": c(), "reef-climber-winch": c()}


def funnel_rs():
    f = lambda: layout(["/Funnel", "/RealOutputs/Funnel"], graph("Clap daddy", FUNNEL, ["/RealOutputs/Funnel/Roller/Voltage Goal"], FUNNEL_STATE))
    return {"reef-funnel-sensors": f(), "reef-funnel-seed": f(), "reef-funnel-debounce": f()}


def finish(L):
    return {k: v for k, v in L.items() if not k.startswith("_")}


def poot():
    r = Robot(POSE_DATA + "Field Pose", None, ["/RealOutputs/Drive/JoystickDrive/xSpeed", "/RealOutputs/Drive/JoystickDrive/ySpeed", "/RealOutputs/Drive/JoystickDrive/thetaSpeed"])
    L = reef_common(r)
    reef_field = L["_reef_field"]
    PIVOT = [rot("/RealOutputs/Intake/Arms0/Position Goal"), rot("/Intake/Arms0/Position")]
    INTAKE_STATE = [("/RealOutputs/Intake/Pivot Goal", "String"), ("/RealOutputs/Intake/Roller Goal", "String"), ("/RealOutputs/Intake/Has Coral", "Boolean"), ("/RealOutputs/Intake/At Goal", "Boolean")]
    ARM = [rot("/RealOutputs/Manipulator/Arms0/Position Goal"), rot("/Manipulator/Arms0/Position")]
    MANIP_STATE = [("/RealOutputs/Manipulator/Roller Goal", "String"), ("/RealOutputs/Manipulator/Has Coral", "Boolean"), ("/RealOutputs/Manipulator/Has Algae", "Boolean"), ("/RealOutputs/Manipulator/Arm At Goal", "Boolean")]
    pivot = lambda: graph("Pivot", PIVOT, ["/Intake/Arms0/Velocity"], INTAKE_STATE)
    rollers = lambda: graph("Rollers", ["/RealOutputs/Intake/RollerInner/Voltage Goal", "/RealOutputs/Intake/RollerOuter/Voltage Goal"], ["/Intake/RollerInner/Velocity"], INTAKE_STATE)
    arm = lambda: graph("Arm", ARM, ["/Manipulator/Arms0/Velocity"], MANIP_STATE + [("/Manipulator/Arms0/GainSlot", "String")])
    climber = lambda: layout(["/Climber", "/RealOutputs/Climber"], graph("Climber", ["/Climber/DeploymentPositionRadians"], ["/RealOutputs/Climber/Roller/Voltage Goal"], [("/RealOutputs/Climber/isClimbed", "Boolean"), ("/RealOutputs/Climber/override", "Boolean")]))
    L.update({
        "poot-reef-txty": layout([REEF_DATA], reef_field("Reef pose")),
        "poot-score-side": layout([REEF_DATA], reef_field(), graph("Side", [TAG], discrete=[(REEF_DATA + "Score Side", "String")])),
        "poot-cameras": layout(["/Vision/Cameras"], reef_field("Poses"), graph("Cameras", ["/Vision/Cameras/camera_frontleft/ProcessingFPS", "/Vision/Cameras/camera_frontright/ProcessingFPS", "/Vision/Cameras/camera_backright/ProcessingFPS", "/Vision/Cameras/camera_backbottomleft/ProcessingFPS"])),
        "poot-intake-pivot": layout(["/Intake/Arms0"], pivot()),
        "poot-intake-sensors": layout(["/Intake/Sensors"], graph("Sensors", [], discrete=[("/Intake/Sensors/LeftCANRange", "Boolean"), ("/Intake/Sensors/RightCANRange", "Boolean"), ("/RealOutputs/Intake/Has Coral", "Boolean")])),
        "poot-intake-has-coral": layout(["/RealOutputs/Intake"], graph("Coral", [], discrete=[("/Intake/Sensors/LeftCANRange", "Boolean"), ("/Intake/Sensors/RightCANRange", "Boolean"), ("/RealOutputs/Intake/Has Coral", "Boolean")])),
        "poot-intake-rollers": layout(["/RealOutputs/Intake"], rollers(), pivot()),
        "poot-intake-at-goal": layout(["/RealOutputs/Intake"], pivot(), rollers()),
    })
    for lesson in ["poot-manipulator-continuous", "poot-manipulator-sim-ff", "poot-manipulator-sim-control", "poot-manipulator-side", "poot-manipulator-at-goal", "poot-manipulator-hold", "poot-manipulator-slots"]:
        L[lesson] = layout(["/RealOutputs/Manipulator"], arm(), graph("Roller", ["/RealOutputs/Manipulator/Roller/Voltage Goal"], ["/Manipulator/Roller/Velocity"], MANIP_STATE))
    del L["reef-limelights"]  # Poot's cameras are its own lesson
    L.update({"poot-climber-climbed": climber(), "poot-climber-release": climber(), "poot-climber-winch": climber()})
    L.update(superstructure(r, L["_elevator"], arm()))
    L["poot-pose-wait"] = L["reef-ss-pose-command"]
    L["poot-dot-edges"] = L["reef-ss-edge-command"]
    L.update({
        "poot-intake-sequence": layout(["/RealOutputs/Superstructure"], graph("Intake", [], discrete=SS_STATE[:3] + INTAKE_STATE[2:3]), pivot()),
        "poot-score-sequence": layout(["/RealOutputs/Superstructure"], reef_field("Align"), graph("Score", ELEVATOR, discrete=SS_STATE[:3] + [(REEF_DATA + "Coral/At Coral Setpoint", "Boolean")])),
        "poot-dynamic-height": layout(["/RealOutputs/RobotState/Operator Input Data"], graph("Height", ELEVATOR, discrete=SS_STATE[:1] + REEF_STATE[1:])),
        "poot-bindings-intake": layout(["/DriverStation/Joystick0"], graph("Intake", [], discrete=SS_STATE[:3] + INTAKE_STATE[2:3]), pivot()),
        "poot-autos": layout(["/NetworkInputs"], reef_field("Auto"), graph("Auto", ELEVATOR, discrete=[MODE] + SS_STATE[:1])),
    })
    return finish(L)


def redundancy():
    r = Robot(POSE_DATA + "Field Pose", None, ["/RealOutputs/Drive/JoystickDrive/xSpeed", "/RealOutputs/Drive/JoystickDrive/ySpeed", "/RealOutputs/Drive/JoystickDrive/thetaSpeed"])
    L = reef_common(r)
    reef_field = L["_reef_field"]
    SLIDE = ["/RealOutputs/Intake/Extension0/Position Goal", "/Intake/Extension0/Position"]
    INTAKE_STATE = [("/RealOutputs/Intake/Extension Goal", "String"), ("/RealOutputs/Intake/Roller Goal", "String"), ("/RealOutputs/Intake/At Goal", "Boolean")]
    ARM = [rot("/RealOutputs/Manipulator/Arms0/Position Goal"), rot("/Manipulator/Arms0/Position")]
    MANIP_STATE = [("/RealOutputs/Manipulator/Arm Goal", "String"), ("/RealOutputs/Manipulator/Roller Goal", "String"), ("/RealOutputs/Manipulator/Has Algae", "Boolean"), ("/RealOutputs/Manipulator/Intaking Algae", "Boolean"), ("/RealOutputs/Manipulator/Arm At Goal", "Boolean")]
    slide = lambda: graph("Slide", SLIDE, ["/Intake/Extension0/Velocity"], INTAKE_STATE)
    arm = lambda: graph("Arm", ARM, ["/Manipulator/Arms0/Velocity"], MANIP_STATE)
    roller = lambda: graph("Roller", ["/Manipulator/Roller/VelocityRadiansPerSecond"], ["/Manipulator/Roller/AccelerationRadiansPerSecondSquared", "/Manipulator/Roller/AppliedVolts"], MANIP_STATE)
    L.update(funnel_rs())
    L["red-funnel-auto-close"] = layout(["/RealOutputs/Funnel"], graph("Clap daddy", FUNNEL, discrete=FUNNEL_STATE + [("/RealOutputs/Manipulator/Has Coral", "Boolean")]))
    L.update({
        "red-intake-slide": layout(["/Intake/Extension0"], slide()),
        "red-intake-periodic": layout(["/RealOutputs/Intake"], slide(), graph("Roller", ["/RealOutputs/Intake/Roller/Voltage Goal"], ["/Intake/Roller/Velocity"], INTAKE_STATE)),
        "red-intake-has-coral": layout(["/Intake/Extension0"], slide()),
        "red-intake-homing": layout(["/Intake/Extension0"], slide()),
        "red-manipulator-roller-sim": layout(["/Manipulator/Roller"], roller()),
        "red-manipulator-has-algae": layout(["/Manipulator/Roller"], roller()),
        "red-manipulator-hold": layout(["/Manipulator/Roller"], graph("Hold", ["/Manipulator/Roller/AppliedVolts"], ["/Manipulator/Roller/TorqueCurrentAmps"], [("/RealOutputs/RobotState/Has Algae", "Boolean")] + MANIP_STATE[1:2])),
        "red-manipulator-at-goal": layout(["/RealOutputs/Manipulator"], arm()),
        "red-manipulator-homing": layout(["/Manipulator/Arms0"], arm()),
    })
    L.update(climber_rs())
    L.update(superstructure(r, L["_elevator"], arm(), slide()))
    L.update({
        "red-intake-sequence": layout(["/RealOutputs/Superstructure"], graph("Intake", [], discrete=SS_STATE[:3] + FUNNEL_STATE + [("/RealOutputs/Manipulator/Has Coral", "Boolean")])),
        "red-score-sequence": layout(["/RealOutputs/Superstructure"], reef_field("Align"), graph("Score", ELEVATOR, discrete=SS_STATE[:3] + [(REEF_DATA + "Coral/At Coral Setpoint", "Boolean")])),
        "red-algae-sequence": layout(["/RealOutputs/Superstructure"], r.field("Algae", ALGAE()), graph("Algae", ELEVATOR, discrete=SS_STATE[:3] + [("/RealOutputs/RobotState/Has Algae", "Boolean"), (REEF_DATA + "Algae/At Algae Setpoint", "Boolean")])),
        "red-autos": layout(["/NetworkInputs"], reef_field("Auto"), graph("Auto", ELEVATOR, discrete=[MODE] + SS_STATE[:1])),
    })
    return finish(L)


def stackup():
    r = Robot(POSE_DATA + "Field Pose", None, ["/RealOutputs/Drive/JoystickDrive/xSpeed", "/RealOutputs/Drive/JoystickDrive/ySpeed", "/RealOutputs/Drive/JoystickDrive/thetaSpeed"])
    L = reef_common(r)
    reef_field = L["_reef_field"]
    elevator = L["_elevator"]
    MANIP = [("/RealOutputs/Manipulator/Has Coral", "Boolean"), ("/RealOutputs/Manipulator/ASS At Setpoint", "Boolean")]
    roller = lambda: graph("Roller", ["/Manipulator/TorqueCurrentAmps"], ["/Manipulator/AppliedVolts"], MANIP)
    L.update({
        "stack-elevator-command": layout(["/RealOutputs/Elevator"], elevator()),
        "stack-elevator-voltage": layout(["/Elevator/Extension0"], graph("Elevator", ["/Elevator/Extension0/Position"], ["/RealOutputs/Elevator/Extension0/Voltage Goal"], ELEVATOR_STATE)),
    })
    L.update(funnel_rs())
    L["stack-funnel-intake"] = layout(["/RealOutputs/Funnel"], graph("Clap daddy", FUNNEL, ["/RealOutputs/Funnel/Roller/Voltage Goal"], FUNNEL_STATE + MANIP[:1]))
    L.update({
        "stack-manipulator-has-coral": layout(["/Manipulator"], roller()),
        "stack-manipulator-intake": layout(["/Manipulator"], roller()),
        "stack-manipulator-rotations": layout(["/Manipulator"], graph("Turns", ["/Manipulator/PositionRadians", "/RealOutputs/Manipulator/ASS Setpoint"], ["/Manipulator/AppliedVolts"], MANIP)),
        "stack-manipulator-algae-arm": layout(["/Manipulator"], graph("Turns", ["/Manipulator/PositionRadians", "/RealOutputs/Manipulator/ASS Setpoint"], ["/Manipulator/AppliedVolts"], MANIP)),
    })
    L.update(climber_rs())
    L.update({
        "stack-intake-sequence": layout(["/RealOutputs/Funnel"], elevator(), graph("Intake", ["/RealOutputs/Funnel/Roller/Voltage Goal", "/Manipulator/AppliedVolts"], discrete=FUNNEL_STATE + MANIP[:1])),
        "stack-score-sequence": layout(["/RealOutputs/Elevator"], reef_field("Align"), graph("Score", ELEVATOR, ["/Manipulator/AppliedVolts"], ELEVATOR_STATE + [(REEF_DATA + "Coral/At Coral Setpoint", "Boolean")])),
        "stack-auto": layout(["/NetworkInputs"], reef_field("Auto"), graph("Auto", ELEVATOR, ["/Manipulator/AppliedVolts"], [MODE] + ELEVATOR_STATE[:1])),
    })
    return finish(L)


TRACKS = {"turnover": turnover, "doomspiral": doomspiral, "poot": poot, "redundancy": redundancy, "stackup": stackup}

# NT4 types as sim-smoke --list prints them, and what AdvantageScope calls them.
NT_TYPES = {"double": {"Number"}, "int": {"Number"}, "float": {"Number"}, "boolean": {"Boolean"}, "string": {"String"},
            "struct:Pose2d": {"Pose2d"}, "struct:Pose2d[]": {"Pose2d[]"}, "struct:Rotation2d": {"Rotation2d"},
            "struct:ChassisVelocities": {"ChassisVelocities"}, "struct:SwerveModuleVelocity[]": {"SwerveModuleVelocity[]"}}


def check(used, topics_file):
    published = {}
    pat = re.compile(r"^(?:constant|changed)\s+/AdvantageKit(/.*?)\s+\[(\S+)\]\s")
    for line in open(topics_file):
        m = pat.match(line)
        if m:
            published[m.group(1)] = m.group(2)
    bad = []
    for key, log_type in sorted(set(used)):
        if key.endswith("/value") and log_type == "Number":
            parent = key[: -len("/value")]
            if published.get(parent) != "struct:Rotation2d":
                bad.append(f"{key}: no Rotation2d {parent} (it's {published.get(parent)})")
            continue
        nt = published.get(key)
        if nt is None:
            bad.append(f"{key}: not published")
        elif log_type not in NT_TYPES.get(nt, set()):
            bad.append(f"{key}: published as {nt}, the layout says {log_type}")
    return bad


def main():
    track = sys.argv[1]
    layouts = TRACKS[track]()
    lessons = [l["id"] for l in json.load(open(os.path.join(HERE, "..", track, "course.json")))["lessons"]]
    missing = [l for l in lessons if l not in layouts]
    extra = [l for l in layouts if l not in lessons]
    out = os.path.join(HERE, "..", track, "ascope")
    os.makedirs(out, exist_ok=True)
    for lesson in lessons:
        if lesson in layouts:
            with open(os.path.join(out, lesson + ".json"), "w") as f:
                json.dump(layouts[lesson], f, indent=2)
                f.write("\n")
    print(f"{track}: {len(lessons) - len(missing)} layouts")
    problems = [f"no layout for lesson {l}" for l in missing] + [f"layout for unknown lesson {l}" for l in extra]
    if len(sys.argv) > 2:
        problems += check(USED, sys.argv[2])
    for p in problems:
        print("  " + p)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
