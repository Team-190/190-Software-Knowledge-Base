package first.robot.lessons;

import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.DegreesPerSecond;
import static org.wpilib.units.Units.Radians;

import first.robot.subsystems.shared.turret.Turret;
import first.robot.subsystems.shared.turret.TurretConstants;
import first.robot.subsystems.shared.turret.TurretIO;
import first.robot.subsystems.shared.turret.TurretState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants;
import first.robot.testing.Peek;
import org.wpilib.command2.Subsystem;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Voltage;

/**
 * Turnover's turret on a motor with nothing attached: the test says where the turret is and how
 * fast it turns, and sees what the motor was told.
 */
final class TurretFake implements TurretIO {
  static final TurretConstants CONSTANTS = V2_TurnoverShooterConstants.TURRET_CONSTANTS;

  /** Where the turret is, in degrees (more than one turn is fine), and how fast it turns. */
  double angleDeg;
  double velocityDegPerSec;

  /** The last position goal the motor was told, its velocity and its feedforward; or null. */
  Angle goal;
  AngularVelocity goalVelocity;
  double feedforward;
  Voltage volts;
  /** Whether the turret says it's at its goal. */
  boolean atGoal;

  /** The robot, as the turret's suppliers report it. */
  Pose2d robotPose = Pose2d.ZERO;
  ChassisVelocities robotVelocity = new ChassisVelocities();

  final Turret turret =
      new Turret(this, new Subsystem() {}, "Test", () -> robotPose, () -> robotVelocity, CONSTANTS);

  @Override
  public void updateInputs(TurretIOInputs inputs) {
    inputs.angle = Degrees.of(angleDeg);
    inputs.velocity = DegreesPerSecond.of(velocityDegPerSec);
  }

  @Override
  public void setPositionGoal(Angle goal, AngularVelocity velocity, double feedforward) {
    this.goal = goal;
    this.goalVelocity = velocity;
    this.feedforward = feedforward;
  }

  @Override
  public void setPositionGoal(Angle goal, double feedforward) {
    this.goal = goal;
    this.goalVelocity = null;
    this.feedforward = feedforward;
  }

  @Override
  public boolean atPositionGoal(Angle positionReference) {
    return atGoal;
  }

  @Override
  public void setVoltageGoal(Voltage volts) {
    this.volts = volts;
  }

  /** The last goal, in degrees (NaN if none). */
  double goalDeg() {
    return goal == null ? Double.NaN : goal.in(Degrees);
  }

  TurretState state() {
    return Peek.field(turret, "state");
  }

  TurretState previousState() {
    return Peek.field(turret, "previousState");
  }

  void force(TurretState state) {
    Peek.set(turret, "state", state);
  }

  void loop() {
    turret.periodic();
  }

  /** Where the turret itself is on the field, and which way its zero points, for the robot at {@code robot}. */
  static Pose2d turretPose(Pose2d robot) {
    var t = CONSTANTS.robotToTurretTransform;
    return robot.transformBy(new Transform2d(t.getX(), t.getY(), t.getRotation().toRotation2d()));
  }

  /** The middle of the turret's range, in degrees. */
  static double middleDeg() {
    return (CONSTANTS.minAngle.in(Degrees) + CONSTANTS.maxAngle.in(Degrees)) / 2;
  }

  static double minDeg() {
    return CONSTANTS.minAngle.in(Degrees);
  }

  static double maxDeg() {
    return CONSTANTS.maxAngle.in(Degrees);
  }

  /** The difference between two directions, in degrees, from -180 to 180. */
  static double turnBetween(Rotation2d a, Rotation2d b) {
    return a.minus(b).getDegrees();
  }

  static double rad(double deg) {
    return Degrees.of(deg).in(Radians);
  }
}
