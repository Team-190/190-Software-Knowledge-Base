package first.robot.subsystems.spindexer;

import org.littletonrobotics.junction.AutoLog;

/** DoomSpiral's spindexer: a spinning floor that walks fuel to a feeder, then a kicker. */
public interface SpindexerIO {
  @AutoLog
  class SpindexerIOInputs {
    public double spindexerVelocityRadiansPerSecond = 0.0;
    public double spindexerAppliedVolts = 0.0;
    public double feederAppliedVolts = 0.0;
    /** Fuel still in the robot. On the real robot a beam break counts it; here the sim does. */
    public int fuelCount = 0;
  }

  default void updateInputs(SpindexerIOInputs inputs) {}

  default void setVoltages(double spindexerVolts, double feederVolts) {}
}
