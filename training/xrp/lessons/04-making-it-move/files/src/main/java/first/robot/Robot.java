package first.robot;

import org.wpilib.framework.TimedRobot;
import org.wpilib.xrp.XRPMotor;

/**
 * Robot.java coordinates everything the robot does. WPILib calls the methods in this class
 * automatically, over and over, while the robot program is running.
 */
public class Robot extends TimedRobot {
  private final XRPMotor motor = new XRPMotor(0);

  // #region periodic
  /** Runs every 20 ms (50 times per second), no matter what mode the robot is in. */
  @Override
  public void robotPeriodic() {
    // #student 04-making-it-move Make the motor spin at full speed forward. (Throttle goes from -1.0 to 1.0.)
    motor.setThrottle(1.0);
    // #else
    // #endstudent
  }
  // #endregion
}
