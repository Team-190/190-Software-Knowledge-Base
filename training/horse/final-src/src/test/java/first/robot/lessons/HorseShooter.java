package first.robot.lessons;

import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooter;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.wpilib.math.geometry.Rotation2d;

/** A shooter on fake motors, and a way to set what RobotState worked out for it. */
final class HorseShooter {
  final Fakes.Flywheel flywheel = new Fakes.Flywheel();
  final Fakes.Hood hood = new Fakes.Hood();
  /** Whether fuel is feeding into the shooter (the hopper is running). */
  boolean hopperRunning;
  final V3_HorseShooter shooter;

  HorseShooter() {
    shooter = HorseLessonTest.offScheduler(new V3_HorseShooter(flywheel, hood, () -> hopperRunning));
  }

  ShooterGoal goal() {
    return Peek.field(shooter, "shooterGoal");
  }

  /** Runs the shooter's periodic() twice, so the motors' readings catch up with its goals. */
  void loop() {
    shooter.periodic();
    shooter.periodic();
  }

  /** Pretends RobotState worked out this score shot (and this feed shot). */
  static void aim(double scoreDegrees, double scoreRadPerSec, double feedDegrees, double feedRadPerSec) {
    Peek.setStatic(V3_HorseRobotState.class, "scoreAngle", Rotation2d.fromDegrees(scoreDegrees));
    Peek.setStatic(V3_HorseRobotState.class, "scoreVelocity", RadiansPerSecond.of(scoreRadPerSec));
    Peek.setStatic(V3_HorseRobotState.class, "feedAngle", Rotation2d.fromDegrees(feedDegrees));
    Peek.setStatic(V3_HorseRobotState.class, "feedVelocity", RadiansPerSecond.of(feedRadPerSec));
  }

  static void inAllianceZone(boolean inZone) {
    Peek.setStatic(V3_HorseRobotState.class, "inAllianceZone", inZone);
  }

  /** Puts the fake hood and flywheel exactly where they were asked to be. */
  void arrive() {
    if (hood.goal != null) hood.position = hood.goal;
    if (flywheel.goal != null) flywheel.velocity = flywheel.goal;
  }
}
