package first.robot.commands;

import first.robot.subsystems.drive.Drive;
import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.trajectory.TrapezoidProfile;

/**
 * Drives to a pose on the field and stops there, like 2k26's shared AutoAlignCommand. Each of x,
 * y, and heading gets its own profiled PID controller, using Turnover's gains.
 */
public class AutoAlignCommand extends Command {
  // #region constants
  private static final double LINEAR_KP = 3.0;
  private static final double LINEAR_KD = 0.15;
  private static final double MAX_LINEAR_VELOCITY = 2.5; // m/s
  private static final double MAX_LINEAR_ACCELERATION = 3.0; // m/s²
  private static final double LINEAR_TOLERANCE = 0.03; // m

  private static final double THETA_KP = 2.0 * Math.PI;
  private static final double THETA_KD = 0.05;
  private static final double MAX_ANGULAR_VELOCITY = Math.PI; // rad/s
  /**
   * The real command passes Double.POSITIVE_INFINITY here ("no limit"). WPILib 2027's
   * TrapezoidProfile turns that into NaN, so use a big finite number instead.
   */
  private static final double MAX_ANGULAR_ACCELERATION = 8 * Math.PI; // rad/s²
  private static final double THETA_TOLERANCE = Math.toRadians(0.5);
  // #endregion

  private final Drive drive;
  private final Supplier<Pose2d> target;

  // #region controllers
  private final ProfiledPIDController x =
      new ProfiledPIDController(LINEAR_KP, 0, LINEAR_KD, new TrapezoidProfile.Constraints(MAX_LINEAR_VELOCITY, MAX_LINEAR_ACCELERATION));
  private final ProfiledPIDController y =
      new ProfiledPIDController(LINEAR_KP, 0, LINEAR_KD, new TrapezoidProfile.Constraints(MAX_LINEAR_VELOCITY, MAX_LINEAR_ACCELERATION));
  private final ProfiledPIDController theta =
      new ProfiledPIDController(THETA_KP, 0, THETA_KD, new TrapezoidProfile.Constraints(MAX_ANGULAR_VELOCITY, MAX_ANGULAR_ACCELERATION));
  // #endregion

  public AutoAlignCommand(Drive drive, Supplier<Pose2d> target) {
    this.drive = drive;
    this.target = target;
    addRequirements(drive);
    x.setTolerance(LINEAR_TOLERANCE);
    y.setTolerance(LINEAR_TOLERANCE);
    theta.setTolerance(THETA_TOLERANCE);
    // -179° and 179° are 2° apart: turn the short way.
    theta.enableContinuousInput(-Math.PI, Math.PI);
  }

  // #region initialize
  @Override
  public void initialize() {
    // Start each profile from where the robot is *and how fast it's already going*, so taking
    // over mid-drive is smooth instead of slamming to a stop first.
    Pose2d pose = drive.getPose();
    ChassisVelocities field = drive.getRobotVelocity().toFieldRelative(pose.getRotation());
    x.reset(pose.getX(), field.vx);
    y.reset(pose.getY(), field.vy);
    theta.reset(pose.getRotation().getRadians(), field.omega);
    Logger.recordOutput("AutoAlign/Goal", target.get());
  }
  // #endregion

  // #region execute
  @Override
  public void execute() {
    Pose2d pose = drive.getPose();
    Pose2d goal = target.get();
    // Field-relative speeds that move each axis toward the goal along its own profile...
    ChassisVelocities field =
        new ChassisVelocities(
            x.calculate(pose.getX(), goal.getX()),
            y.calculate(pose.getY(), goal.getY()),
            theta.calculate(pose.getRotation().getRadians(), goal.getRotation().getRadians()));
    // ...turned into robot-relative speeds for the drive.
    drive.runVelocity(field.toRobotRelative(pose.getRotation()));
    Logger.recordOutput("AutoAlign/Setpoint", new Pose2d(x.getSetpoint().position, y.getSetpoint().position, pose.getRotation()));
  }
  // #endregion

  @Override
  public boolean isFinished() {
    return x.atGoal() && y.atGoal() && theta.atGoal();
  }

  @Override
  public void end(boolean interrupted) {
    drive.stop();
  }
}
