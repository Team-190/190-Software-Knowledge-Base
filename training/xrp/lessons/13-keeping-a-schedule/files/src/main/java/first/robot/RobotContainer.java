package first.robot;

import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;

/**
 * Where the robot is put together: which subsystems exist, and which commands they run. Robot.java
 * stays tiny and just asks RobotContainer what to do.
 */
public class RobotContainer {
  // #region drive
  private final XRPDrive drive =
      new XRPDrive(
          Constants.LEFT_MOTOR_ID,
          Constants.RIGHT_MOTOR_ID,
          Constants.LEFT_ENCODER_CHANNEL_A,
          Constants.LEFT_ENCODER_CHANNEL_B,
          Constants.RIGHT_ENCODER_CHANNEL_A,
          Constants.RIGHT_ENCODER_CHANNEL_B);
  // #endregion

  // #region auto
  /** Drive forward, turn left, then drive forward again along the new heading. */
  public Command getAutonomousCommand() {
    // #student 13-keeping-a-schedule Drive forward 5 rotations, turn left a quarter turn (to 270°), then drive 3 rotations holding 270°, one after another.
    return Commands.sequence(
        drive.driveDistance(5.0), drive.turn(270.0), drive.driveDistance(3.0, 270.0));
    // #else
    // return Commands.none();
    // #endstudent
  }
  // #endregion
}
