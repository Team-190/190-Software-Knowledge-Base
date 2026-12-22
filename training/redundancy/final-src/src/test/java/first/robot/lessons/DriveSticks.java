package first.robot.lessons;

import first.robot.commands.DriveCommands;
import first.robot.subsystems.shared.drive.DriveConstants;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

/** Redundancy's teleop drive command, on a {@link RecordingDrive}, with the sticks held still. */
final class DriveSticks {
  private DriveSticks() {}

  /** Driving with the sticks at (x forward, y left, turn left), facing {@code heading}. */
  static Command sticks(RecordingDrive drive, double x, double y, double turn, Rotation2d heading) {
    StateBench.place(new Pose2d(3, 3, heading));
    return DriveCommands.joystickDrive(drive, () -> x, () -> y, () -> turn, () -> false, () -> false, () -> false);
  }

  static Command sticks(RecordingDrive drive, double x, double y, double turn) {
    return sticks(drive, x, y, turn, Rotation2d.ZERO);
  }

  static double deadband() {
    return DriveConstants.DRIVER_DEADBAND;
  }

  static double maxSpeed() {
    return DriveConstants.DRIVE_CONFIG.maxLinearVelocityMetersPerSecond();
  }

  static double maxTurn() {
    return DriveConstants.DRIVE_CONFIG.maxAngularVelocity();
  }
}
