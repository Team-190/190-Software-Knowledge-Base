package first.robot.subsystems.drive;

import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.system.DCMotor;

/** Swerve geometry and gains. Numbers are close to 190's 2024-2026 drivetrains (SDS MK4i, L2-ish). */
public final class DriveConstants {
  private DriveConstants() {}

  /** Distance between left and right wheels, and front and back wheels, in meters. */
  public static final double TRACK_WIDTH_METERS = 0.57;
  public static final double WHEEL_RADIUS_METERS = 0.0508; // 4 in wheels

  /** Front-left, front-right, back-left, back-right, measured from the robot's center. */
  public static final Translation2d[] MODULE_TRANSLATIONS = {
    new Translation2d(TRACK_WIDTH_METERS / 2, TRACK_WIDTH_METERS / 2),
    new Translation2d(TRACK_WIDTH_METERS / 2, -TRACK_WIDTH_METERS / 2),
    new Translation2d(-TRACK_WIDTH_METERS / 2, TRACK_WIDTH_METERS / 2),
    new Translation2d(-TRACK_WIDTH_METERS / 2, -TRACK_WIDTH_METERS / 2),
  };
  public static final String[] MODULE_NAMES = {"FrontLeft", "FrontRight", "BackLeft", "BackRight"};

  public static final DCMotor DRIVE_MOTOR = DCMotor.getKrakenX60(1);
  public static final DCMotor TURN_MOTOR = DCMotor.getKrakenX60(1);
  public static final double DRIVE_GEAR_RATIO = 6.12;
  public static final double TURN_GEAR_RATIO = 150.0 / 7.0;

  /** Top wheel speed, m/s. Free speed of the motor through the gearbox, minus ~15% for losses. */
  public static final double MAX_LINEAR_SPEED =
      DRIVE_MOTOR.freeSpeed / DRIVE_GEAR_RATIO * WHEEL_RADIUS_METERS * 0.85;
  /** Top spin rate, rad/s: top wheel speed around the circle the modules sit on. */
  public static final double MAX_ANGULAR_SPEED =
      MAX_LINEAR_SPEED / MODULE_TRANSLATIONS[0].getNorm();

  // Closed-loop gains. On the real robot these run on the TalonFX; here, in the sim IO.
  public static final double DRIVE_KS = 0.0;
  public static final double DRIVE_KV = 12.0 / (DRIVE_MOTOR.freeSpeed / DRIVE_GEAR_RATIO); // volts per wheel rad/s
  public static final double DRIVE_KP = 0.05;
  public static final double TURN_KP = 8.0;
  public static final double TURN_KD = 0.0;
}
