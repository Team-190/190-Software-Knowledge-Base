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
  private final XRPGyro gyro;
  private final XRPRangefinder rangefinder;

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
    gyro = new XRPGyro();
    rangefinder = new XRPRangefinder();

    motorRight.setInverted(true);
    encoderLeft.setDistancePerPulse(Constants.WHEEL_ROTATIONS_PER_PULSE);
    encoderRight.setDistancePerPulse(Constants.WHEEL_ROTATIONS_PER_PULSE);
    // No gyro.reset(): at power-on the XRP's gyro reads 180°, which we treat as forward.
  }

  // #region driveDistance-overloads
  /** Drives straight ahead (the starting heading, 180°) for {@code distance} wheel rotations. */
  public void driveDistance(double distance) {
    // #student 12-turning-point Drive straight ahead: the other driveDistance, holding the forward heading.
    driveDistance(distance, Constants.FORWARD_HEADING_DEGREES);
    // #else
    // #endstudent
  }

  /** Drives {@code distance} wheel rotations while holding {@code targetAngle} degrees. */
  public void driveDistance(double distance, double targetAngle) {
    // #student 12-turning-point Heading error, wrapped so we always turn the short way.
    double error = wrapDegrees(targetAngle - getAngle());
    // #else
    // double error = targetAngle - getAngle();
    // #endstudent
    double correction = Constants.DRIVE_KP * error;

    boolean beforeTarget = encoderLeft.getDistance() <= distance;
    boolean pathIsClear = getDistanceToWallMeters() > Constants.WALL_STOP_DISTANCE_METERS;

    if (beforeTarget && pathIsClear) {
      motorLeft.setThrottle(Constants.DRIVE_SPEED - correction);
      motorRight.setThrottle(Constants.DRIVE_SPEED + correction);
    } else {
      stop();
    }
  }
  // #endregion

  // #region point-turn
  /** Spins in place until the robot faces {@code targetAngle} degrees. */
  public void turn(double targetAngle) {
    // #region wrap-call
    // #student 12-turning-point Heading error, wrapped so we always turn the short way.
    double error = wrapDegrees(targetAngle - getAngle());
    // #else
    // double error = targetAngle - getAngle();
    // #endstudent
    // #endregion
    // #region d-term
    // #student 12-turning-point PD: P pushes toward the target; D (minus TURN_KD times the spin rate) brakes so you do not overshoot.
    double rate = gyro.getRateZ();
    double turnSpeed = Constants.TURN_KP * error - Constants.TURN_KD * rate;
    // #else
    // double turnSpeed = Constants.TURN_KP * error;
    // #endstudent
    // #endregion
    // #student 12-turning-point Limit the speed to MAX_TURN_SPEED, then spin in place (one wheel forward, one back).
    turnSpeed = Math.clamp(turnSpeed, -Constants.MAX_TURN_SPEED, Constants.MAX_TURN_SPEED);

    // Positive turnSpeed turns left (counter-clockwise): left wheel backward, right wheel forward.
    motorLeft.setThrottle(-turnSpeed);
    motorRight.setThrottle(turnSpeed);
    // #else
    // #endstudent
  }
  // #endregion

  // #region radius-turn
  /** Sweeps around a curve of {@code radiusInches} until the robot faces {@code targetAngle}. */
  public void turn(double targetAngle, double radiusInches) {
    // #student 12-turning-point Sweep around a circle: the outside wheel at the PD speed, the inside wheel slower by the ratio of the two circles' radii.
    double error = wrapDegrees(targetAngle - getAngle());
    double rate = gyro.getRateZ();
    double turnSpeed = Constants.TURN_KP * error - Constants.TURN_KD * rate;

    // The outside wheel uses our PD output; the inside wheel covers a shorter path, so it goes
    // slower by the ratio of the two circles' radii.
    double outerSpeed = Math.clamp(Math.abs(turnSpeed), 0.0, Constants.MAX_TURN_SPEED);
    double halfTrack = Constants.TRACK_WIDTH_INCHES / 2.0;
    double innerSpeed = outerSpeed * (radiusInches - halfTrack) / (radiusInches + halfTrack);

    if (turnSpeed > 0) {
      // Turning left: the left wheel is on the inside of the curve.
      motorLeft.setThrottle(innerSpeed);
      motorRight.setThrottle(outerSpeed);
    } else {
      motorLeft.setThrottle(outerSpeed);
      motorRight.setThrottle(innerSpeed);
    }
    // #else
    // #endstudent
  }
  // #endregion

  // #region wrap
  /** Squeezes any angle into the range [-180, 180) so we always turn the short way around. */
  private static double wrapDegrees(double degrees) {
    // #student 12-turning-point Squeeze any angle into [-180, 180). Careful: Java's % keeps the sign of the left side.
    double wrapped = (degrees + 180.0) % 360.0;
    if (wrapped < 0) {
      // Java's % keeps the sign of the left side, so -90 % 360 is -90, not 270.
      wrapped += 360.0;
    }
    return wrapped - 180.0;
    // #else
    // return degrees;
    // #endstudent
  }
  // #endregion

  /** Our heading in degrees. Counter-clockwise (turning left) is positive. */
  public double getAngle() {
    return gyro.getAngleZ();
  }

  /** How far away the nearest thing in front of the robot is, in meters (maxes out at 4). */
  public double getDistanceToWallMeters() {
    return rangefinder.getDistance();
  }

  public void stop() {
    motorLeft.disable();
    motorRight.disable();
  }
}
