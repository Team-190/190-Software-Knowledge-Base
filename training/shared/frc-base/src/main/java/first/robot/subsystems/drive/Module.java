package first.robot.subsystems.drive;

import static first.robot.subsystems.drive.DriveConstants.WHEEL_RADIUS_METERS;

import org.littletonrobotics.junction.Logger;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.math.kinematics.SwerveModuleVelocity;

/** Logic for one module. Like every 190 mechanism, it only talks to its IO interface. */
public class Module {
  private final ModuleIO io;
  private final ModuleIOInputsAutoLogged inputs = new ModuleIOInputsAutoLogged();
  private final String name;

  public Module(ModuleIO io, String name) {
    this.io = io;
    this.name = name;
  }

  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Drive/Module" + name, inputs);
  }

  /** Drives toward a target speed and angle. Returns what was actually commanded, for logging. */
  public SwerveModuleVelocity run(SwerveModuleVelocity target) {
    // Never turn more than 90°: flip the wheel direction instead.
    SwerveModuleVelocity optimized = target.optimize(getAngle());
    // Slow the wheel while it's still pointing the wrong way.
    optimized = optimized.cosineScale(getAngle());
    io.setDriveVelocity(optimized.velocity / WHEEL_RADIUS_METERS);
    io.setTurnPosition(optimized.angle);
    return optimized;
  }

  public void stop() {
    io.stop();
  }

  public Rotation2d getAngle() {
    return inputs.turnPosition;
  }

  public SwerveModulePosition getPosition() {
    return new SwerveModulePosition(inputs.drivePositionRadians * WHEEL_RADIUS_METERS, getAngle());
  }

  public SwerveModuleVelocity getVelocity() {
    return new SwerveModuleVelocity(inputs.driveVelocityRadiansPerSecond * WHEEL_RADIUS_METERS, getAngle());
  }
}
