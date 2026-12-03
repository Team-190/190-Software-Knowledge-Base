package first.robot.subsystems.shooter;

import org.wpilib.math.system.DCMotor;

/** Turnover's hood and flywheel (2k26 V2_TurnoverShooterConstants), in radians. */
public final class ShooterConstants {
  private ShooterConstants() {}

  // Hood: a Kraken X44 tilting the shot through three stages.
  public static final DCMotor HOOD_MOTOR = DCMotor.getKrakenX44(1);
  public static final double HOOD_GEAR_RATIO = (18.0 / 12.0) * (28.0 / 8.0) * (324.0 / 14.0);
  public static final double HOOD_MOI = 0.0001;
  public static final double HOOD_MIN_RADIANS = Math.toRadians(0.3);
  public static final double HOOD_MAX_RADIANS = Math.toRadians(27.5);
  public static final double HOOD_KP = 40.0; // volts per radian
  public static final double HOOD_TOLERANCE_RADIANS = Math.toRadians(1.0);

  // Flywheel: two Kraken X60s.
  public static final DCMotor FLYWHEEL_MOTOR = DCMotor.getKrakenX60(2);
  public static final double FLYWHEEL_GEAR_RATIO = 1.0;
  public static final double FLYWHEEL_MOI = 0.004;
  public static final double FLYWHEEL_KV = 12.0 / (FLYWHEEL_MOTOR.freeSpeed / FLYWHEEL_GEAR_RATIO);
  public static final double FLYWHEEL_KP = 0.05;
  /** "At speed" means within 3% of the goal. */
  public static final double FLYWHEEL_TOLERANCE = 0.03;
}
