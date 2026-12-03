package first.robot.subsystems.v3_Poot.superstructure.intake;

import org.littletonrobotics.junction.AutoLog;

/** The intake's two CANrange coral sensors (GompeiLib has no sensor component for these). */
public interface V3_PootIntakeSensorIO {
  @AutoLog
  public static class V3_PootIntakeSensorIOInputs {
    // Left and right from the robot's point of view, with the intake at the front.
    public boolean leftCANRange = false;
    public boolean rightCANRange = false;
  }

  public default void updateInputs(V3_PootIntakeSensorIOInputs inputs) {}
}
