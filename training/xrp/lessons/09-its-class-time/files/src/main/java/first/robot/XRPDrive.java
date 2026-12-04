package first.robot;

import org.wpilib.hardware.rotation.Encoder;
import org.wpilib.xrp.XRPMotor;

/** Everything the XRP needs to drive, bundled into one object. */
public class XRPDrive {
  // #region fields
  private final XRPMotor motorLeft;
  private final XRPMotor motorRight;
  private final Encoder encoderLeft;
  private final Encoder encoderRight;
  // #endregion

  // #region constructor
  public XRPDrive(
      int leftMotorID,
      int rightMotorID,
      int leftEncoderChannelA,
      int leftEncoderChannelB,
      int rightEncoderChannelA,
      int rightEncoderChannelB) {
    // #student 09-its-class-time Create the motors and encoders from the parameters, invert the right motor, and set the encoders' distance per pulse (from Constants).
    motorLeft = new XRPMotor(leftMotorID);
    motorRight = new XRPMotor(rightMotorID);
    encoderLeft = new Encoder(leftEncoderChannelA, leftEncoderChannelB);
    encoderRight = new Encoder(rightEncoderChannelA, rightEncoderChannelB);

    motorRight.setInverted(true);
    encoderLeft.setDistancePerPulse(Constants.WHEEL_ROTATIONS_PER_PULSE);
    encoderRight.setDistancePerPulse(Constants.WHEEL_ROTATIONS_PER_PULSE);
    // #else
    // motorLeft = null;
    // motorRight = null;
    // encoderLeft = null;
    // encoderRight = null;
    // #endstudent
  }
  // #endregion

  // #region driveDistance
  /** Drives forward until the left wheel has turned {@code distance} rotations, then stops. */
  public void driveDistance(double distance) {
    // #student 09-its-class-time Your drive-to-a-distance logic from Robot.java, now using the fields and Constants.
    if (encoderLeft.getDistance() <= distance) {
      motorLeft.setThrottle(Constants.DRIVE_SPEED);
      motorRight.setThrottle(Constants.DRIVE_SPEED);
    } else {
      stop();
    }
    // #else
    // #endstudent
  }
  // #endregion

  public void stop() {
    // #student 09-its-class-time Turn both motors off.
    motorLeft.disable();
    motorRight.disable();
    // #else
    // #endstudent
  }
}
