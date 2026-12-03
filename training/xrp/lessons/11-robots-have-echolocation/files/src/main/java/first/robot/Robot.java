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
    drive.driveDistance(Constants.TARGET_DISTANCE_ROTATIONS);
    System.out.println("Distance to wall (m): " + drive.getDistanceToWallMeters());
  }
  // #endregion
}
