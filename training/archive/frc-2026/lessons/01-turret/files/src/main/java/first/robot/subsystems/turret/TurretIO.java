package first.robot.subsystems.turret;

import org.littletonrobotics.junction.AutoLog;

public interface TurretIO {
  // #region inputs
  @AutoLog
  class TurretIOInputs {
    /** Turret angle, 0 = facing the robot's front, counter-clockwise positive. Not wrapped. */
    public double positionRadians = 0.0;
    public double velocityRadiansPerSecond = 0.0;
    public double appliedVolts = 0.0;
    public double currentAmps = 0.0;
    public double goalRadians = 0.0;
  }
  // #endregion

  default void updateInputs(TurretIOInputs inputs) {}

  default void setVoltage(double volts) {}

  /**
   * Closed-loop position. {@code feedforwardVolts} is added on top: the voltage needed to keep up
   * with a target that's moving, like the hub while the robot drives.
   */
  default void setPositionGoal(double radians, double feedforwardVolts) {}
}
