package first.robot.subsystems.arm;

import org.wpilib.math.system.DCMotor;

/**
 * Whiplash's arm (2k24 WhiplashArmConstants). Angles in radians: 0 = pointing straight forward
 * (horizontal), π/2 = straight up.
 */
public final class ArmConstants {
  private ArmConstants() {}

  public static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
  public static final double GEAR_RATIO = 60.666666666;
  public static final double LENGTH_METERS = 0.381;
  /**
   * kg·m². The real constants file says 0.004, which looks like a placeholder: a 2.7 kg arm 38 cm
   * long is about 0.13, and that's what makes this sim need the kG 190 measured on the robot.
   */
  public static final double MOI = 0.13;
  public static final double MIN_ANGLE = Math.toRadians(18.75); // resting on the hard stop
  public static final double MAX_ANGLE = Math.toRadians(114.0);

  // #region gains
  /** Volts to hold the arm level (horizontal). Whiplash's measured value. */
  public static final double KG = 0.14124;
  public static final double KS = 0.0;
  /** Volts per rad/s: 12 V over the arm's free speed. */
  public static final double KV = 12.0 / (MOTOR.freeSpeed / GEAR_RATIO);
  public static final double KP = 30.0; // volts per radian
  public static final double MAX_VELOCITY = 8.0; // rad/s
  public static final double MAX_ACCELERATION = 30.0; // rad/s²
  public static final double TOLERANCE = Math.toRadians(1.0);
  // #endregion

  // #region goals
  /** Whiplash's fixed arm goals. (SPEAKER and FEED were calculated from distance; not here yet.) */
  public enum ArmGoal {
    STOW(20.0),
    EJECT(45.0),
    SUBWOOFER(57.0),
    PREAMP(90.0),
    AMP(110.0);

    public final double radians;

    ArmGoal(double degrees) {
      this.radians = Math.toRadians(degrees);
    }
  }
  // #endregion
}
