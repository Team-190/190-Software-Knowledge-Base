package first.robot.subsystems.arm;

import org.littletonrobotics.junction.AutoLog;

public interface ArmIO {
  @AutoLog
  class ArmIOInputs {
    public double positionRadians = 0.0;
    public double velocityRadiansPerSecond = 0.0;
    public double appliedVolts = 0.0;
    public double currentAmps = 0.0;
    public double goalRadians = 0.0;
    public double setpointRadians = 0.0;
  }

  default void updateInputs(ArmIOInputs inputs) {}

  default void setPositionGoal(double radians) {}
}
