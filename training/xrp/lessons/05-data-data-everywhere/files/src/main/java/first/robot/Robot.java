package first.robot;

import org.wpilib.framework.TimedRobot;
import org.wpilib.xrp.XRPMotor;

/**
 * Robot.java coordinates everything the robot does. WPILib calls the methods in this class
 * automatically, over and over, while the robot program is running.
 */
public class Robot extends TimedRobot {
  // #region ids
  // #student 05-data-data-everywhere Store the two motor channel numbers (left is 0, right is 1) in int variables.
  private final int leftMotorID = 0;
  private final int rightMotorID = 1;
  // #else
  // #endstudent
  // #endregion

  // #region motors
  // #student 05-data-data-everywhere Make a motor object for each side, using your ID variables.
  private final XRPMotor motorLeft = new XRPMotor(leftMotorID);
  private final XRPMotor motorRight = new XRPMotor(rightMotorID);
  // #else
  // private final XRPMotor motor = new XRPMotor(0);
  // #endstudent
  // #endregion

  // #region constructor
  /** Runs once, when the robot program starts. */
  public Robot() {
    // #student 05-data-data-everywhere One motor is mounted backwards. Which one, and how do you flip it?
    // The right motor is mounted facing the opposite way, so "forward" for it is backwards.
    motorRight.setInverted(true);
    // #else
    // #endstudent
  }
  // #endregion

  // #region periodic
  @Override
  public void robotPeriodic() {
    // #student 05-data-data-everywhere Drive both motors forward.
    motorLeft.setThrottle(1.0);
    motorRight.setThrottle(1.0);
    // #else
    // motor.setThrottle(1.0);
    // #endstudent
  }
  // #endregion
}
