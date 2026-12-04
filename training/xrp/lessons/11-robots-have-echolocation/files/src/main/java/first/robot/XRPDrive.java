package first.robot;

import org.wpilib.hardware.rotation.Encoder;
import org.wpilib.xrp.XRPGyro;
import org.wpilib.xrp.XRPMotor;
import org.wpilib.xrp.XRPRangefinder;

/** Everything the XRP needs to drive, bundled into one object. */
public class XRPDrive {
  private final XRPMotor motorLeft;
  private final XRPMotor motorRight;
  private final Encoder encoderLeft;
  private final Encoder encoderRight;
  // #region gyro-field
  private final XRPGyro gyro;
  // #endregion
  // #region rangefinder-field
  private final XRPRangefinder rangefinder;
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
    gyro = new XRPGyro();
    // #endregion
    // #region rangefinder-construct
    // #student 11-robots-have-echolocation Create the rangefinder.
    rangefinder = new XRPRangefinder();
    // #else
    // rangefinder = null;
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
    double targetAngle = Constants.FORWARD_HEADING_DEGREES;
    double error = targetAngle - getAngle();
    double correction = Constants.DRIVE_KP * error;

    // #region two-conditions
    boolean beforeTarget = encoderLeft.getDistance() <= distance;
    // #student 11-robots-have-echolocation Is the path clear? (Is the nearest thing farther away than WALL_STOP_DISTANCE_METERS?)
    boolean pathIsClear = getDistanceToWallMeters() > Constants.WALL_STOP_DISTANCE_METERS;
    // #else
    // boolean pathIsClear = true;
    // #endstudent

    if (beforeTarget && pathIsClear) {
      motorLeft.setThrottle(Constants.DRIVE_SPEED - correction);
      motorRight.setThrottle(Constants.DRIVE_SPEED + correction);
    } else {
      stop();
    }
    // #endregion
  }
  // #endregion

  // #region getAngle
  /** Our heading in degrees. Counter-clockwise (turning left) is positive. */
  public double getAngle() {
    return gyro.getAngleZ();
  }
  // #endregion

  // #region getDistanceToWall
  /** How far away the nearest thing in front of the robot is, in meters (maxes out at 4). */
  public double getDistanceToWallMeters() {
    // #student 11-robots-have-echolocation Read the distance from the rangefinder.
    return rangefinder.getDistance();
    // #else
    // return 4.0;
    // #endstudent
  }
  // #endregion

  public void stop() {
    motorLeft.disable();
    motorRight.disable();
  }
}
