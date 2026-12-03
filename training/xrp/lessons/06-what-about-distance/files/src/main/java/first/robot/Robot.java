package first.robot;

// #region imports
import org.wpilib.framework.TimedRobot;
import org.wpilib.hardware.rotation.Encoder;
import org.wpilib.xrp.XRPMotor;
// #endregion

/**
 * Robot.java coordinates everything the robot does. WPILib calls the methods in this class
 * automatically, over and over, while the robot program is running.
 */
public class Robot extends TimedRobot {
  private final int leftMotorID = 0;
  private final int rightMotorID = 1;

  // #region encoder-ids
  // #student 06-what-about-distance Store the four encoder channel numbers (left: 4 and 5, right: 6 and 7).
  private final int leftEncoderChannelA = 4;
  private final int leftEncoderChannelB = 5;
  private final int rightEncoderChannelA = 6;
  private final int rightEncoderChannelB = 7;
  // #else
  // #endstudent
  // #endregion

  private final XRPMotor motorLeft = new XRPMotor(leftMotorID);
  private final XRPMotor motorRight = new XRPMotor(rightMotorID);

  // #region encoders
  // #student 06-what-about-distance Make an Encoder object for each side from its two channels.
  private final Encoder encoderLeft = new Encoder(leftEncoderChannelA, leftEncoderChannelB);
  private final Encoder encoderRight = new Encoder(rightEncoderChannelA, rightEncoderChannelB);
  // #else
  // #endstudent
  // #endregion

  /** Runs once, when the robot program starts. */
  public Robot() {
    motorRight.setInverted(true);
  }

  // #region periodic
  @Override
  public void robotPeriodic() {
    // motorLeft.setThrottle(1.0);
    // motorRight.setThrottle(1.0);

    // #student 06-what-about-distance Print the left encoder reading every loop.
    System.out.println("Left encoder: " + encoderLeft.getDistance());
    // #else
    // #endstudent
  }
  // #endregion
}
