package first.robot.subsystems.v3_Poot.superstructure.manipulator;

import org.littletonrobotics.junction.AutoLog;

/** The manipulator's CANrange, which sees a coral or algae in the claw. */
public interface V3_PootManipulatorSensorIO {
  @AutoLog
  public static class V3_PootManipulatorSensorIOInputs {
    public boolean canRangeGot = false;
  }

  public default void updateInputs(V3_PootManipulatorSensorIOInputs inputs) {}
}
