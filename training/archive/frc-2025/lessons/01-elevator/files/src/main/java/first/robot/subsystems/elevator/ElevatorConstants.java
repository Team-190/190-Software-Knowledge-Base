package first.robot.subsystems.elevator;

import org.wpilib.math.system.DCMotor;
import org.wpilib.math.util.Units;

/** Poot's elevator (2k25 ElevatorConstants, V3_POOT), in meters. */
public final class ElevatorConstants {
  private ElevatorConstants() {}

  public static final DCMotor MOTORS = DCMotor.getKrakenX60(2);
  public static final double GEAR_RATIO = 4.0;
  public static final double DRUM_RADIUS_METERS = Units.inchesToMeters(2.211 / 2.0);
  public static final double CARRIAGE_MASS_KG = 6.8;
  public static final double MIN_HEIGHT_METERS = 0.0;
  public static final double MAX_HEIGHT_METERS = Units.inchesToMeters(53);

  // #region gains
  /** Volts to hold the carriage still against gravity. Poot's tuned value was 0.355. */
  public static final double KG = 0.40;
  /** Volts per m/s of carriage speed: 12 V over the free speed. Poot's sim used 2.6. */
  public static final double KV = 12.0 / (MOTORS.freeSpeed / GEAR_RATIO * DRUM_RADIUS_METERS);
  public static final double KS = 0.0;
  public static final double KP = 40.0; // volts per meter of error
  public static final double KD = 0.0;
  // #endregion

  // #region profile
  /** Poot's real limits: cruise at 5 m/s, accelerate at 11 m/s². */
  public static final double CRUISE_VELOCITY = 5.0;
  public static final double MAX_ACCELERATION = 11.0;
  public static final double TOLERANCE_METERS = 0.02;
  // #endregion

  // #region positions
  /** Scoring heights on Poot. (The real enum has 16, for coral and algae.) */
  public enum ElevatorPosition {
    STOW(0.0),
    L2(Units.inchesToMeters(12.5)),
    L3(Units.inchesToMeters(12.5 + 15.87)),
    L4(Units.inchesToMeters(50));

    public final double meters;

    ElevatorPosition(double meters) {
      this.meters = meters;
    }
  }
  // #endregion
}
