package first.robot.subsystems.turret;

import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.system.DCMotor;

/** Turnover's turret (2k26 V2_TurnoverShooterConstants.TURRET_CONSTANTS), in radians. */
public final class TurretConstants {
  private TurretConstants() {}

  public static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
  /** Two belt/gear stages: 54:8 then 86:10. */
  public static final double GEAR_RATIO = (54.0 / 8.0) * (86.0 / 10.0);
  public static final double MOI = 0.004; // kg·m²

  // #region range
  /** The turret can't spin forever: wires run through it. Turnover's range is 0° to 615°. */
  public static final double MIN_ANGLE_RADIANS = Math.toRadians(0.0);
  public static final double MAX_ANGLE_RADIANS = Math.toRadians(615.0);
  // #endregion

  /** Where the turret's pivot sits relative to the robot's center, in meters. */
  public static final Translation2d ROBOT_TO_TURRET = new Translation2d(-0.10, 0.0);

  // Position control, in volts per radian of turret error. The real turret runs this loop on the
  // TalonFX at 1 kHz with kD; the sim's loop runs at 50 Hz, where any kD makes this light, fast
  // turret chatter, so it's P-only here.
  public static final double KP = 30.0;
  public static final double KD = 0.0;
  /** Volts per rad/s of turret speed: 12 V over the turret's free speed. */
  public static final double KV = 12.0 / (MOTOR.freeSpeed / GEAR_RATIO);

  public static final double TOLERANCE_RADIANS = Math.toRadians(2.0);
}
