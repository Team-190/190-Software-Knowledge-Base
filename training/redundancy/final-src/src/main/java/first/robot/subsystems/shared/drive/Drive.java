package first.robot.subsystems.shared.drive;

import choreo.trajectory.SwerveSample;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIO;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIO;
import first.robot.RobotState;
import first.robot.commands.DriveCommands;
import first.robot.util.LoggedChoreo.LoggedAutoFactory;
import lombok.Getter;
import org.littletonrobotics.junction.Logger;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

/**
 * Poot's drivetrain: GompeiLib's {@link SwerveDrive} (modules, gyro, odometry signals, PathPlanner
 * setup) plus the one thing the 2025 robots add on top, following Choreo trajectories.
 */
public class Drive extends SwerveDrive {
  @Getter private final LoggedAutoFactory autoFactory;

  public Drive(
      GyroIO gyroIO,
      SwerveModuleIO flModuleIO,
      SwerveModuleIO frModuleIO,
      SwerveModuleIO blModuleIO,
      SwerveModuleIO brModuleIO) {
    super(
        DriveConstants.DRIVE_CONSTANTS,
        gyroIO,
        flModuleIO,
        frModuleIO,
        blModuleIO,
        brModuleIO,
        RobotState::getRobotPoseField,
        RobotState::resetRobotPose);

    autoFactory =
        new LoggedAutoFactory(
            RobotState::getRobotPoseField,
            RobotState::resetRobotPose,
            this::choreoDrive,
            true,
            this);
  }

  /** Follows one Choreo sample: the sample's velocity, plus PID feedback toward its pose. */
  public void choreoDrive(SwerveSample sample) {
    // #student reef-choreo-follow Follow one Choreo sample: the sample's velocity plus PID feedback toward the sample's pose.
    Pose2d pose = RobotState.getRobotPoseReef();
    double xFF = sample.vx;
    double yFF = sample.vy;
    double rotationFF = sample.omega;

    double xFeedback = DriveCommands.getAutoXController().calculate(pose.getX(), sample.x);
    double yFeedback = DriveCommands.getAutoYController().calculate(pose.getY(), sample.y);
    double rotationFeedback =
        DriveCommands.getAutoHeadingController()
            .calculate(pose.getRotation().getRadians(), sample.heading);

    ChassisVelocities velocity =
        new ChassisVelocities(xFF + xFeedback, yFF + yFeedback, rotationFF + rotationFeedback)
            .toRobotRelative(Rotation2d.fromRadians(sample.heading));

    runVelocity(velocity);
    Logger.recordOutput("Auto/Setpoint", sample.getPose());
    // #else
    // runVelocity(new ChassisVelocities());
    // #endstudent
  }
}
