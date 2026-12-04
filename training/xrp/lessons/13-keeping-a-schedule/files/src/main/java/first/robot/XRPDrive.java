package first.robot;

import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.hardware.rotation.Encoder;
import org.wpilib.xrp.XRPGyro;
import org.wpilib.xrp.XRPMotor;
import org.wpilib.xrp.XRPRangefinder;

// #region subsystem
/** The XRP drivetrain, as an official WPILib subsystem. */
public class XRPDrive extends SubsystemBase {
  // #endregion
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

  // ---------------------------------------------------------------------------------------------
  // Commands: the actions other code is allowed to ask this subsystem to do.
  // ---------------------------------------------------------------------------------------------

  // #region driveDistance-command
  /** Drives {@code distance} wheel rotations while holding {@code targetAngle} degrees. */
  public Command driveDistance(double distance, double targetAngle) {
    // #student 13-keeping-a-schedule A command: reset the encoders when it starts, drive at the heading every loop, finish at the distance or a wall, and stop at the end.
    return startRun(this::resetEncoders, () -> driveAtHeading(targetAngle))
        .until(
            () ->
                encoderLeft.getDistance() >= distance
                    || getDistanceToWallMeters() <= Constants.WALL_STOP_DISTANCE_METERS)
        .finallyDo(this::stop);
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }

  /** Drives straight ahead (the starting heading, 180°) for {@code distance} wheel rotations. */
  public Command driveDistance(double distance) {
    return driveDistance(distance, Constants.FORWARD_HEADING_DEGREES);
  }
  // #endregion

  // #region turn-commands
  /** Spins in place until the robot faces {@code targetAngle} degrees. */
  public Command turn(double targetAngle) {
    // #student 13-keeping-a-schedule A command: point-turn toward the angle every loop until facing it, then stop.
    return run(() -> pointTurnToward(targetAngle))
        .until(() -> isFacing(targetAngle))
        .finallyDo(this::stop);
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }

  /** Sweeps around a curve of {@code radiusInches} until the robot faces {@code targetAngle}. */
  public Command turn(double targetAngle, double radiusInches) {
    // #student 13-keeping-a-schedule Same, but sweeping around the radius.
    return run(() -> sweepToward(targetAngle, radiusInches))
        .until(() -> isFacing(targetAngle))
        .finallyDo(this::stop);
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }
  // #endregion

  // ---------------------------------------------------------------------------------------------
  // The math from earlier lessons, now private: only this subsystem's commands use it.
  // ---------------------------------------------------------------------------------------------

  private void driveAtHeading(double targetAngle) {
    double error = wrapDegrees(targetAngle - getAngle());
    double correction = Constants.DRIVE_KP * error;
    motorLeft.setThrottle(Constants.DRIVE_SPEED - correction);
    motorRight.setThrottle(Constants.DRIVE_SPEED + correction);
  }

  private double turnOutput(double targetAngle) {
    double error = wrapDegrees(targetAngle - getAngle());
    return Constants.TURN_KP * error - Constants.TURN_KD * gyro.getRateZ();
  }

  private void pointTurnToward(double targetAngle) {
    double turnSpeed =
        Math.clamp(
            turnOutput(targetAngle), -Constants.MAX_TURN_SPEED, Constants.MAX_TURN_SPEED);
    motorLeft.setThrottle(-turnSpeed);
    motorRight.setThrottle(turnSpeed);
  }

  private void sweepToward(double targetAngle, double radiusInches) {
    double turnSpeed = turnOutput(targetAngle);
    double outerSpeed = Math.clamp(Math.abs(turnSpeed), 0.0, Constants.MAX_TURN_SPEED);
    double halfTrack = Constants.TRACK_WIDTH_INCHES / 2.0;
    double innerSpeed = outerSpeed * (radiusInches - halfTrack) / (radiusInches + halfTrack);
    if (turnSpeed > 0) {
      motorLeft.setThrottle(innerSpeed);
      motorRight.setThrottle(outerSpeed);
    } else {
      motorLeft.setThrottle(outerSpeed);
      motorRight.setThrottle(innerSpeed);
    }
  }

  // #region isFacing
  private boolean isFacing(double targetAngle) {
    // #student 13-keeping-a-schedule Facing it = close enough (TURN_TOLERANCE_DEGREES) AND barely spinning (TURN_SETTLED_RATE...).
    boolean closeEnough =
        Math.abs(wrapDegrees(targetAngle - getAngle())) < Constants.TURN_TOLERANCE_DEGREES;
    boolean settled = Math.abs(gyro.getRateZ()) < Constants.TURN_SETTLED_RATE_DEGREES_PER_SECOND;
    return closeEnough && settled;
    // #else
    // return true;
    // #endstudent
  }
  // #endregion

  private static double wrapDegrees(double degrees) {
    double wrapped = (degrees + 180.0) % 360.0;
    if (wrapped < 0) {
      wrapped += 360.0;
    }
    return wrapped - 180.0;
  }

  private void resetEncoders() {
    encoderLeft.reset();
    encoderRight.reset();
  }

  /** Our heading in degrees. Counter-clockwise (turning left) is positive. */
  public double getAngle() {
    return gyro.getAngleZ();
  }

  /** How far away the nearest thing in front of the robot is, in meters (maxes out at 4). */
  public double getDistanceToWallMeters() {
    return rangefinder.getDistance();
  }

  private void stop() {
    motorLeft.disable();
    motorRight.disable();
  }
}
