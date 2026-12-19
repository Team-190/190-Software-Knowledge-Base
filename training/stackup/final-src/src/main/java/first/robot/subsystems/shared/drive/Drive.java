package first.robot.subsystems.shared.drive;

import com.pathplanner.lib.commands.FollowPathCommand;
import com.pathplanner.lib.config.PIDConstants;
import com.pathplanner.lib.config.RobotConfig;
import com.pathplanner.lib.controllers.PPHolonomicDriveController;
import com.pathplanner.lib.path.PathPlannerPath;
import com.pathplanner.lib.util.PathPlannerLogging;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIO;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIO;
import first.robot.RobotState;
import first.robot.util.AllianceFlipUtil;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.geometry.Pose2d;

/**
 * The 2025 robots' drivetrain: GompeiLib's {@link SwerveDrive} (modules, gyro, odometry signals,
 * PathPlanner setup) plus the one thing these robots add on top, following PathPlanner paths
 * against the reef-localized pose.
 */
public class Drive extends SwerveDrive {
  /** PathPlanner's controller: the path's velocity, plus PID feedback toward the path's pose. */
  private final PPHolonomicDriveController autoController =
      new PPHolonomicDriveController(
          new PIDConstants(
              DriveConstants.AUTO_TRANSLATION_GAINS.kP().getAsDouble(),
              0.0,
              DriveConstants.AUTO_TRANSLATION_GAINS.kD().getAsDouble()),
          new PIDConstants(
              DriveConstants.AUTO_ROTATION_GAINS.kP().getAsDouble(),
              0.0,
              DriveConstants.AUTO_ROTATION_GAINS.kD().getAsDouble()));

  /** Mass, MOI and module layout from deploy/pathplanner/settings.json. */
  private final RobotConfig robotConfig;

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

    try {
      robotConfig = RobotConfig.fromGUISettings();
    } catch (Exception e) {
      throw new RuntimeException("Failed to load PathPlanner robot config", e);
    }

    // What the path follower is doing, for AdvantageScope.
    PathPlannerLogging.setLogActivePathCallback(
        poses -> Logger.recordOutput("Auto/Trajectory", poses.toArray(new Pose2d[0])));
    PathPlannerLogging.setLogTargetPoseCallback(pose -> Logger.recordOutput("Auto/Setpoint", pose));
  }

  /**
   * Follows a PathPlanner path. Every auto path ends at the reef, so this tracks the reef-localized
   * pose, not the field pose GompeiLib's AutoBuilder uses. Red alliance flips the path.
   */
  public Command followPath(PathPlannerPath path) {
    // #student reef-path-follow Follow a PathPlanner path against RobotState's reef pose: build a FollowPathCommand with autoController and robotConfig.
    return new FollowPathCommand(
        path,
        RobotState::getRobotPoseReef,
        this::getMeasuredChassisVelocities,
        (velocities, feedforwards) -> runVelocity(velocities),
        autoController,
        robotConfig,
        AllianceFlipUtil::shouldFlip,
        this);
    // #else
    // return Commands.none();
    // #endstudent
  }

  /** Puts the robot at the path's starting pose (flipped for red), like the start of a match. */
  public Command resetPoseTo(PathPlannerPath path) {
    return Commands.runOnce(
        () ->
            RobotState.resetRobotPose(
                AllianceFlipUtil.apply(path.getStartingHolonomicPose().orElse(new Pose2d()))));
  }
}
