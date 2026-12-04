package first.robot.subsystems.roller;

import org.littletonrobotics.junction.AutoLog;

/**
 * Everything the Roller subsystem needs from hardware, and nothing about which hardware. Real
 * motors, the physics sim, and log replay each get their own implementation.
 */
public interface RollerIO {
  // #region inputs
  /** Sensor readings, refreshed every loop. @AutoLog generates RollerIOInputsAutoLogged. */
  @AutoLog
  class RollerIOInputs {
    public double positionRadians = 0.0;
    public double velocityRadiansPerSecond = 0.0;
    public double appliedVolts = 0.0;
    public double currentAmps = 0.0;
  }
  // #endregion

  // #region methods
  /** Fill {@code inputs} with the latest sensor readings. */
  default void updateInputs(RollerIOInputs inputs) {}

  /** Command the motor. Positive = intake. */
  default void setVoltage(double volts) {}
  // #endregion
}
