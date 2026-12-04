package first.robot.subsystems.shared.funnel;

import org.littletonrobotics.junction.AutoLog;
import org.wpilib.math.geometry.Rotation2d;

/** The funnel's beam break and the clap daddy's absolute encoder. */
public interface FunnelSensorIO {
  @AutoLog
  public static class FunnelSensorIOInputs {
    public boolean hasCoral = false;
    public Rotation2d clapDaddyAbsolutePosition = new Rotation2d();
  }

  public default void updateInputs(FunnelSensorIOInputs inputs) {}
}
