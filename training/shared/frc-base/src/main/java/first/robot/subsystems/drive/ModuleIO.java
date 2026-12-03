package first.robot.subsystems.drive;

import org.littletonrobotics.junction.AutoLog;
import org.wpilib.math.geometry.Rotation2d;

/** One swerve module: a drive motor that spins the wheel and a turn motor that steers it. */
public interface ModuleIO {
  @AutoLog
  class ModuleIOInputs {
    public double drivePositionRadians = 0.0;
    public double driveVelocityRadiansPerSecond = 0.0;
    public double driveAppliedVolts = 0.0;
    public double driveCurrentAmps = 0.0;

    public Rotation2d turnPosition = Rotation2d.ZERO;
    public double turnVelocityRadiansPerSecond = 0.0;
    public double turnAppliedVolts = 0.0;
    public double turnCurrentAmps = 0.0;
  }

  default void updateInputs(ModuleIOInputs inputs) {}

  /** Closed-loop wheel speed, in radians per second of the wheel. */
  default void setDriveVelocity(double wheelRadiansPerSecond) {}

  /** Closed-loop steering angle. */
  default void setTurnPosition(Rotation2d angle) {}

  default void stop() {}
}
