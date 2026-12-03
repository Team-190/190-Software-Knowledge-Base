package first.robot.subsystems.v2_Redundancy.superstructure.manipulator;

import org.littletonrobotics.junction.AutoLog;

/**
 * The manipulator roller. Redundancy has no game-piece sensor: it tells coral and algae apart by how
 * the roller moves (speed, acceleration and current), and GompeiLib's GenericRoller doesn't report
 * those, so this roller keeps its own IO.
 */
public interface V2_RedundancyManipulatorRollerIO {
  @AutoLog
  public static class V2_RedundancyManipulatorRollerIOInputs {
    public double velocityRadiansPerSecond = 0.0;
    public double accelerationRadiansPerSecondSquared = 0.0;
    public double appliedVolts = 0.0;
    public double supplyCurrentAmps = 0.0;
    public double torqueCurrentAmps = 0.0;
    public double temperatureCelsius = 0.0;
  }

  public default void updateInputs(V2_RedundancyManipulatorRollerIOInputs inputs) {}

  public default void setVoltage(double volts) {}
}
