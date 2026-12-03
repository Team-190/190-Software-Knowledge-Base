package first.robot.subsystems.elevator;

import org.littletonrobotics.junction.AutoLog;

public interface ElevatorIO {
  @AutoLog
  class ElevatorIOInputs {
    public double positionMeters = 0.0;
    public double velocityMetersPerSecond = 0.0;
    public double appliedVolts = 0.0;
    public double currentAmps = 0.0;
    /** Where the elevator is finally headed. */
    public double goalMeters = 0.0;
    /** Where the motion profile says it should be *right now*, on the way to the goal. */
    public double setpointMeters = 0.0;
  }

  default void updateInputs(ElevatorIOInputs inputs) {}

  default void setPositionGoal(double meters) {}

  default void setVoltage(double volts) {}
}
