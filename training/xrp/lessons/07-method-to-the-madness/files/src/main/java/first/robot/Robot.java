package first.robot;

import org.wpilib.framework.TimedRobot;
import org.wpilib.hardware.rotation.Encoder;
import org.wpilib.xrp.XRPMotor;

/**
 * Robot.java coordinates everything the robot does. WPILib calls the methods in this class
 * automatically, over and over, while the robot program is running.
 */
public class Robot extends TimedRobot {
  private final int leftMotorID = 0;
  private final int rightMotorID = 1;

  private final int leftEncoderChannelA = 4;
  private final int leftEncoderChannelB = 5;
  private final int rightEncoderChannelA = 6;
  private final int rightEncoderChannelB = 7;

  // #region conversion
  // #student 07-method-to-the-madness 12 pulses per motor turn; the gearbox turns the wheel once per 48.75 motor turns. How many wheel rotations is one pulse?
  // From the XRP docs: the encoder counts 12 pulses per turn of the motor shaft, and the
  // gearbox turns the wheel once for every 48.75 turns of the motor shaft.
  private final double pulsesPerMotorRotation = 12.0;
  private final double gearRatio = 48.75;
  private final double wheelRotationsPerPulse = 1.0 / (pulsesPerMotorRotation * gearRatio);
  // #else
  // #endstudent
  // #endregion

  private final XRPMotor motorLeft = new XRPMotor(leftMotorID);
  private final XRPMotor motorRight = new XRPMotor(rightMotorID);

  private final Encoder encoderLeft = new Encoder(leftEncoderChannelA, leftEncoderChannelB);
  private final Encoder encoderRight = new Encoder(rightEncoderChannelA, rightEncoderChannelB);

  // #region constructor
  /** Runs once, when the robot program starts. */
  public Robot() {
    motorRight.setInverted(true);

    // #student 07-method-to-the-madness Tell both encoders how far one pulse is, so getDistance() returns wheel rotations.
    encoderLeft.setDistancePerPulse(wheelRotationsPerPulse);
    encoderRight.setDistancePerPulse(wheelRotationsPerPulse);
    // #else
    // #endstudent
  }
  // #endregion

  @Override
  public void robotPeriodic() {
    // motorLeft.setThrottle(1.0);
    // motorRight.setThrottle(1.0);

    System.out.println("Left wheel rotations: " + encoderLeft.getDistance());
  }
}
