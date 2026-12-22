package first.robot.lessons;

import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.RadiansPerSecond;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIO;
import first.robot.subsystems.shared.hood.Hood;
import first.robot.subsystems.shared.turret.Turret;
import first.robot.subsystems.shared.turret.TurretState;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.simulation.SimHooks;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Voltage;

/**
 * Turnover's shooter on fake motors, off the scheduler. RobotState's answers (hood angle, flywheel
 * speed, ...) are whatever the test sets.
 */
final class ShooterBench {
  /** The flywheel motor: what it was last told, and how fast the test says it spins. */
  static final class Flywheel implements GenericFlywheelIO {
    AngularVelocity velocityGoal;
    Voltage volts;
    boolean neutral;
    double velocityRadPerSec;

    @Override
    public void updateInputs(GenericFlywheelIOInputs inputs) {
      inputs.velocity = RadiansPerSecond.of(velocityRadPerSec);
    }

    @Override
    public void setVelocityGoal(AngularVelocity velocityGoal) {
      this.velocityGoal = velocityGoal;
      volts = null;
      neutral = false;
    }

    @Override
    public void setVoltageGoal(Voltage voltageGoal) {
      volts = voltageGoal;
      velocityGoal = null;
      neutral = false;
    }

    @Override
    public void setNeutralControl() {
      neutral = true;
      velocityGoal = null;
      volts = null;
    }

    double goalRadPerSec() {
      return velocityGoal == null ? Double.NaN : velocityGoal.in(RadiansPerSecond);
    }
  }

  final TurretFake turretIO = new TurretFake();
  final HoodFake hoodIO = new HoodFake();
  final Flywheel flywheelIO = new Flywheel();
  boolean staticShooter;
  ChassisVelocities robotVelocity = new ChassisVelocities();
  final V2_TurnoverShooter shooter =
      new V2_TurnoverShooter(turretIO, hoodIO, flywheelIO, () -> robotVelocity, () -> staticShooter);

  ShooterBench() {
    CommandScheduler.getInstance().unregisterSubsystem(shooter);
    // RobotState's answers, as if the robot stood in its alliance zone with the intake out.
    robotState("intakeAtStow", false);
    robotState("shouldHoodTuck", false);
    robotState("inAllianceZone", true);
    robotState("hoodAngle", Rotation2d.fromDegrees(25));
    robotState("flywheelVelocity", RadiansPerSecond.of(300));
    robotState("turretVelocity", RadiansPerSecond.of(0.4));
    robotState("shootLookaheadPose", new Pose2d(2, 4, Rotation2d.ZERO));
    V2_TurnoverRobotState.resetPose(new Pose2d(2, 4, Rotation2d.ZERO));
    turretIO.angleDeg = TurretFake.middleDeg(); // well inside its range
    // The shooter's hood-tuck trigger starts out "tuck" and lets go 0.5 s after it's clear.
    loops(30);
  }

  static void robotState(String field, Object value) {
    Peek.setStatic(V2_TurnoverRobotState.class, field, value);
  }

  void goal(ShooterGoal goal) {
    Peek.set(shooter, "shooterGoal", goal);
  }

  void loop() {
    SimHooks.stepTiming(0.02);
    shooter.periodic();
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  Turret turret() {
    return Peek.field(shooter, "turret");
  }

  Hood hood() {
    return Peek.field(shooter, "hood");
  }

  GenericFlywheel flywheel() {
    return Peek.field(shooter, "flywheel");
  }

  TurretState turretState() {
    return Peek.field(turret(), "state");
  }

  Translation2d turretTarget() {
    return Peek.field(turret(), "translationGoal");
  }

  /** The hood's goal, as last sent to its motor, in degrees (NaN if none). */
  double hoodGoalDeg() {
    return hoodIO.positionGoal == null ? Double.NaN : hoodIO.positionGoal.getDegrees();
  }

  /** Leaves every mechanism doing something else first, so a test sees what the shooter changes. */
  void busy() {
    hood().setPositionGoal(new Setpoint<>(Degrees.of(20), Degrees.of(1), Degrees.of(-90), Degrees.of(90)));
    turret().setVoltageGoal(Volts.of(3));
    flywheel().setVelocityGoal(RadiansPerSecond.of(123));
  }
}
