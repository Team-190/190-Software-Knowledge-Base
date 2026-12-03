package first.robot;

import org.wpilib.framework.TimedRobot;
import org.wpilib.xrp.XRPMotor;

/**
 * Robot.java coordinates everything the robot does. WPILib calls the methods in this class
 * automatically, over and over, while the robot program is running.
 */
public class Robot extends TimedRobot {
  // #region motor
  private final XRPMotor motor = new XRPMotor(0);
  // #endregion

  /** Runs every 20 ms (50 times per second), no matter what mode the robot is in. */
  @Override
  public void robotPeriodic() {}
}
