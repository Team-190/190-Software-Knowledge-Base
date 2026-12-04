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

  private final double pulsesPerMotorRotation = 12.0;
  private final double gearRatio = 48.75;
  private final double wheelRotationsPerPulse = 1.0 / (pulsesPerMotorRotation * gearRatio);

  // #region target
  // #student 08-terms-and-conditionals-apply How far (in wheel rotations) should the robot drive? Store it in a variable.
  private final double targetDistanceRotations = 5.0;
  // #else
  // #endstudent
  // #endregion

  private final XRPMotor motorLeft = new XRPMotor(leftMotorID);
  private final XRPMotor motorRight = new XRPMotor(rightMotorID);

  private final Encoder encoderLeft = new Encoder(leftEncoderChannelA, leftEncoderChannelB);
  private final Encoder encoderRight = new Encoder(rightEncoderChannelA, rightEncoderChannelB);

  /** Runs once, when the robot program starts. */
  public Robot() {
    motorRight.setInverted(true);

    encoderLeft.setDistancePerPulse(wheelRotationsPerPulse);
    encoderRight.setDistancePerPulse(wheelRotationsPerPulse);
  }

  // #region periodic
  @Override
  public void robotPeriodic() {
    // #student 08-terms-and-conditionals-apply Drive both motors at half speed until the left wheel reaches the target, then stop them.
    boolean shouldKeepDriving = encoderLeft.getDistance() <= targetDistanceRotations;

    if (shouldKeepDriving) {
      motorLeft.setThrottle(0.5);
      motorRight.setThrottle(0.5);
    } else {
      motorLeft.disable();
      motorRight.disable();
    }
    // #else
    // #endstudent
  }
  // #endregion
}
