package first.robot.subsystems.v3_Poot.climber;

import org.littletonrobotics.junction.AutoLog;

/**
 * The climber's deployment winch. It turns many times (about -400 radians when climbed), so it
 * reports a plain radian count: GompeiLib's Arm uses Rotation2d, which would wrap at 180 degrees.
 */
public interface V3_PootClimberIO {
  @AutoLog
  public static class V3_PootClimberIOInputs {
    public double deploymentPositionRadians = 0.0;
    public double deploymentVelocityRadiansPerSecond = 0.0;
    public double deploymentAppliedVolts = 0.0;
    public double deploymentSupplyCurrentAmps = 0.0;
    public double deploymentTorqueCurrentAmps = 0.0;
    public double deploymentTemperatureCelsius = 0.0;
  }

  public default void updateInputs(V3_PootClimberIOInputs inputs) {}

  public default void setDeploymentVoltage(double volts) {}
}
