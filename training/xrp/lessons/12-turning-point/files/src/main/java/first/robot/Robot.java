package first.robot;

import org.wpilib.framework.TimedRobot;

/**
 * Robot.java coordinates everything the robot does. WPILib calls the methods in this class
 * automatically, over and over, while the robot program is running.
 */
public class Robot extends TimedRobot {
  private final XRPDrive drive =
      new XRPDrive(
          Constants.LEFT_MOTOR_ID,
          Constants.RIGHT_MOTOR_ID,
          Constants.LEFT_ENCODER_CHANNEL_A,
          Constants.LEFT_ENCODER_CHANNEL_B,
          Constants.RIGHT_ENCODER_CHANNEL_A,
          Constants.RIGHT_ENCODER_CHANNEL_B);

  // #region periodic
  @Override
  public void robotPeriodic() {
    // Try each of these one at a time:
    drive.turn(270.0); // point turn a quarter turn left of forward (180° + 90°)
    // drive.turn(270.0, 12.0); // sweep left around a 12 inch radius
    // drive.driveDistance(5.0, 270.0); // drive 5 rotations while facing 270 degrees
  }
  // #endregion
}
