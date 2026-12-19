package first.robot.lessons;

import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIO;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIO;
import first.robot.subsystems.v2_Turnover.V2_TurnoverConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.wpilib.command2.Command;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.simulation.SimHooks;

/**
 * A drivetrain with no motors that remembers the last speeds it was told to drive at, so a test
 * can see what a drive command asked for.
 */
final class RecordingDrive extends SwerveDrive {
  /** The last speeds passed to {@link #runVelocity}, robot-relative. */
  ChassisVelocities last = new ChassisVelocities();

  RecordingDrive() {
    super(
        V2_TurnoverConstants.DRIVE_CONSTANTS,
        new GyroIO() {},
        new SwerveModuleIO() {},
        new SwerveModuleIO() {},
        new SwerveModuleIO() {},
        new SwerveModuleIO() {},
        V2_TurnoverRobotState::getGlobalPose,
        V2_TurnoverRobotState::resetPose);
  }

  @Override
  public void runVelocity(ChassisVelocities speeds) {
    last = speeds;
  }

  /** Runs {@code command} by hand for {@code loops} robot loops and returns the last speeds it asked for. */
  ChassisVelocities drive(Command command, int loops) {
    command.initialize();
    for (int i = 0; i < loops; i++) {
      SimHooks.stepTiming(0.02);
      command.execute();
    }
    command.end(false);
    return last;
  }

  ChassisVelocities drive(Command command) {
    return drive(command, 1);
  }
}
