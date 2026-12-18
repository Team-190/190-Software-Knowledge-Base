package first.robot.commands.shared;

import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.MetersPerSecond;
import static org.wpilib.units.Units.Radians;
import static org.wpilib.units.Units.RadiansPerSecond;

import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.trajectory.TrapezoidProfile;
import org.wpilib.math.util.Units;
import org.wpilib.command2.Command;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants.AutoAlignConstants;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;

public class AutoAlignCommand extends Command {
  /**
   * "No acceleration limit" for TrapezoidProfile. 2k26 used Double.POSITIVE_INFINITY, but WPILib
   * 2027's TrapezoidProfile computes infinity * 0 = NaN with it, so use a huge finite number.
   */
  private static final double UNLIMITED_ACCELERATION = 1e6;

  /**
   * How slow the robot has to be moving to count as "there", in m/s and rad/s. These can't be 0:
   * WPILib checks that the speed is less than the tolerance, so 0 would never be reached.
   */
  public static final double LINEAR_VELOCITY_TOLERANCE = 0.1;

  public static final double ANGULAR_VELOCITY_TOLERANCE = Units.degreesToRadians(5.0);

  private final SwerveDrive drive;
  private final Pose2d targetPose;
  private final BooleanSupplier valid;
  private final Supplier<Pose2d> robotPose;

  private ChassisVelocities speeds;

  private final ProfiledPIDController alignXController;
  private final ProfiledPIDController alignYController;
  private final ProfiledPIDController alignHeadingController;

  /**
   * Creates a new AutoAlignCommand.
   *
   * @param drive The swerve drive subsystem on which this command will run
   * @param targetPose The pose to which the robot will attempt to align
   * @param valid A boolean supplier that returns true when auto aligning is possible (e.g. when
   *     tags are visible)
   * @param robotPose A supplier that returns the robot's current pose
   * @param constants The swerve drive constants
   */
  public AutoAlignCommand(
      SwerveDrive drive,
      Pose2d targetPose,
      BooleanSupplier valid,
      Supplier<Pose2d> robotPose,
      AutoAlignConstants constants,
      double maxAccelerationMetersPerSecond) {
    this.addRequirements(drive);

    this.drive = drive;
    this.targetPose = targetPose;
    this.valid = valid;
    this.robotPose = robotPose;

    alignXController =
        new ProfiledPIDController(
            constants.xGains().kP().get(),
            0.0,
            constants.xGains().kD().get(),
            new TrapezoidProfile.Constraints(
                constants.xConstraints().maxVelocity().get().in(MetersPerSecond),
                maxAccelerationMetersPerSecond));
    alignYController =
        new ProfiledPIDController(
            constants.yGains().kP().get(),
            0.0,
            constants.yGains().kD().get(),
            new TrapezoidProfile.Constraints(
                constants.yConstraints().maxVelocity().get().in(MetersPerSecond),
                maxAccelerationMetersPerSecond));
    alignHeadingController =
        new ProfiledPIDController(
            constants.rotationGains().kP().get(),
            0.0,
            constants.rotationGains().kD().get(),
            new TrapezoidProfile.Constraints(
                constants.rotationConstraints().maxVelocity().get().in(RadiansPerSecond),
                UNLIMITED_ACCELERATION));

    alignXController.setTolerance(
        constants.xConstraints().goalTolerance().get().in(Meters), LINEAR_VELOCITY_TOLERANCE);
    alignYController.setTolerance(
        constants.yConstraints().goalTolerance().get().in(Meters), LINEAR_VELOCITY_TOLERANCE);

    alignHeadingController.enableContinuousInput(-Math.PI, Math.PI);
    alignHeadingController.setTolerance(
        constants.rotationConstraints().goalTolerance().get().in(Radians),
        ANGULAR_VELOCITY_TOLERANCE);
    speeds = new ChassisVelocities();
  }

  @Override
  public void initialize() {
    Logger.recordOutput("Drive/Auto Align/Goal", targetPose);

    alignHeadingController.reset(
        robotPose.get().getRotation().getRadians(),
        drive.getMeasuredChassisVelocities().omega);
    alignXController.reset(
        robotPose.get().getX(), drive.getMeasuredChassisVelocities().vx);
    alignYController.reset(
        robotPose.get().getY(), drive.getMeasuredChassisVelocities().vy);
  }

  @Override
  public void execute() {

    if (valid.getAsBoolean()) {
      double adjustedXSpeed =
          calculate(
              alignXController,
              targetPose.getX(),
              robotPose.get().getX());
      double adjustedYSpeed =
          calculate(
              alignYController,
              targetPose.getY(),
              robotPose.get().getY());
      double adjustedThetaSpeed =
          calculate(
              alignHeadingController,
              targetPose.getRotation().getRadians(),
              robotPose.get().getRotation().getRadians());
      speeds =
          new ChassisVelocities(adjustedXSpeed, adjustedYSpeed, adjustedThetaSpeed).toRobotRelative(robotPose.get().getRotation());

    } else {
      speeds = new ChassisVelocities();
    }
    Logger.recordOutput("Drive/Auto Align/speeds", speeds);
    drive.runVelocity(speeds);
  }

  @Override
  public void end(boolean interrupted) {
    drive.stop();
    alignHeadingController.reset(robotPose.get().getRotation().getRadians());
    alignXController.reset(robotPose.get().getX());
    alignYController.reset(robotPose.get().getY());
  }

  @Override
  public boolean isFinished() {
    // Return true when the command should end
    return alignXController.atGoal()
        && alignYController.atGoal()
        && alignHeadingController.atGoal();
  }

  /**
   * Runs the controller one step toward the goal. Once it's at the goal (the profile is finished,
   * and the robot is close and nearly still), the output is 0 so the robot rests there. The
   * controller still runs every loop, so it notices if the robot gets pushed away.
   *
   * @param controller The profiled PID controller to use.
   * @param goal Where the motion should end.
   * @param measurement The current measurement.
   * @return The PID output, or 0 at the goal.
   */
  public static double calculate(
      ProfiledPIDController controller, double goal, double measurement) {
    // #student shared-align-calculate Run the controller toward the goal every loop. Return its output, or 0 once it's at the goal.
    double pidOutput = controller.calculate(measurement, goal);

    return controller.atGoal() ? 0.0 : pidOutput;
    // #else
    // return 0.0;
    // #endstudent
  }
}
