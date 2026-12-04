package first.robot;

import org.wpilib.hardware.rotation.Encoder;
import org.wpilib.xrp.XRPGyro;
import org.wpilib.xrp.XRPMotor;

/** Everything the XRP needs to drive, bundled into one object. */
public class XRPDrive {
  private final XRPMotor motorLeft;
  private final XRPMotor motorRight;
  private final Encoder encoderLeft;
  private final Encoder encoderRight;
  // #region gyro-field
  private final XRPGyro gyro;
  // #endregion

  public XRPDrive(
      int leftMotorID,
      int rightMotorID,
      int leftEncoderChannelA,
      int leftEncoderChannelB,
      int rightEncoderChannelA,
      int rightEncoderChannelB) {
    motorLeft = new XRPMotor(leftMotorID);
    motorRight = new XRPMotor(rightMotorID);
    encoderLeft = new Encoder(leftEncoderChannelA, leftEncoderChannelB);
    encoderRight = new Encoder(rightEncoderChannelA, rightEncoderChannelB);
    // #region gyro-construct
    // #student 10-on-the-straight-and-narrow Create the gyro.
    gyro = new XRPGyro();
    // #else
    // gyro = null;
    // #endstudent
    // #endregion

    motorRight.setInverted(true);
    encoderLeft.setDistancePerPulse(Constants.WHEEL_ROTATIONS_PER_PULSE);
    encoderRight.setDistancePerPulse(Constants.WHEEL_ROTATIONS_PER_PULSE);
    // #region gyro-reset
    // No gyro.reset(): the XRP's gyro reads 180° at power-on, and we treat that as forward
    // (Constants.FORWARD_HEADING_DEGREES). Restart the robot program facing the way you want to go.
    // #endregion
  }

  // #region driveDistance
  /**
   * Drives forward until the left wheel has turned {@code distance} rotations, steering to keep
   * facing the direction we started in.
   */
  public void driveDistance(double distance) {
    // #student 10-on-the-straight-and-narrow How far off our heading are we (target minus current)? Multiply by DRIVE_KP to get a steering correction.
    double targetAngle = Constants.FORWARD_HEADING_DEGREES;
    double error = targetAngle - getAngle();
    double correction = Constants.DRIVE_KP * error;
    // #else
    // double correction = 0.0;
    // #endstudent

    if (encoderLeft.getDistance() <= distance) {
      // #student 10-on-the-straight-and-narrow Steer: slow one side and speed up the other by the correction. Which side for turning left?
      motorLeft.setThrottle(Constants.DRIVE_SPEED - correction);
      motorRight.setThrottle(Constants.DRIVE_SPEED + correction);
      // #else
      // motorLeft.setThrottle(Constants.DRIVE_SPEED);
      // motorRight.setThrottle(Constants.DRIVE_SPEED);
      // #endstudent
    } else {
      stop();
    }
  }
  // #endregion

  // #region getAngle
  /** Our heading in degrees. Counter-clockwise (turning left) is positive. */
  public double getAngle() {
    // #student 10-on-the-straight-and-narrow Read the heading from the gyro (the Z axis is turning left/right).
    return gyro.getAngleZ();
    // #else
    // return 0.0;
    // #endstudent
  }
  // #endregion

  public void stop() {
    motorLeft.disable();
    motorRight.disable();
  }
}
