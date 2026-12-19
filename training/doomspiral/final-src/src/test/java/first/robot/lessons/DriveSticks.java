package first.robot.lessons;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.commands.shared.DriveCommands;
import java.util.List;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Rotation2d;

/** A joystick drive command with fixed stick positions, for the drive lessons' tests. */
final class DriveSticks {
  private DriveSticks() {}

  /** Driving with the sticks at (x forward, y left, turn left), facing {@code heading}. */
  static Command sticks(RecordingDrive drive, double x, double y, double turn, Rotation2d heading) {
    return DriveCommands.joystickDrive(
        drive,
        V1_DoomSpiralConstants.DRIVE_CONSTANTS,
        () -> x,
        () -> y,
        () -> turn,
        () -> heading,
        List.of(),
        List.of(),
        List.of(),
        () -> false,
        () -> 1.0);
  }

  static Command sticks(RecordingDrive drive, double x, double y, double turn) {
    return sticks(drive, x, y, turn, Rotation2d.ZERO);
  }

  static double deadband() {
    return V1_DoomSpiralConstants.DRIVE_CONSTANTS.driverDeadband;
  }

}
