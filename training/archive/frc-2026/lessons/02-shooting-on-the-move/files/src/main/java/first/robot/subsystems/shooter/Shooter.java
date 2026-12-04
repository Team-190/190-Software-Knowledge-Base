package first.robot.subsystems.shooter;

import static first.robot.subsystems.shooter.ShooterConstants.*;

import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;

/** Hood and flywheel. The turret is its own subsystem so it can aim while the shooter spins up. */
public class Shooter extends SubsystemBase {
  private final HoodIO hoodIO;
  private final FlywheelIO flywheelIO;
  private final HoodIOInputsAutoLogged hood = new HoodIOInputsAutoLogged();
  private final FlywheelIOInputsAutoLogged flywheel = new FlywheelIOInputsAutoLogged();
  private double hoodGoalRadians = HOOD_MIN_RADIANS;
  private double flywheelGoalRadiansPerSecond = 0.0;

  public Shooter(HoodIO hoodIO, FlywheelIO flywheelIO) {
    this.hoodIO = hoodIO;
    this.flywheelIO = flywheelIO;
  }

  @Override
  public void periodic() {
    hoodIO.updateInputs(hood);
    flywheelIO.updateInputs(flywheel);
    Logger.processInputs("Shooter/Hood", hood);
    Logger.processInputs("Shooter/Flywheel", flywheel);
    Logger.recordOutput("Shooter/HoodGoalDegrees", Math.toDegrees(hoodGoalRadians));
    Logger.recordOutput("Shooter/FlywheelGoalRadiansPerSecond", flywheelGoalRadiansPerSecond);
    Logger.recordOutput("Shooter/Ready", isReady());
  }

  // #region ready
  /** Both the hood and the flywheel are where the shot needs them. */
  public boolean isReady() {
    boolean hoodReady = Math.abs(hood.positionRadians - hoodGoalRadians) < HOOD_TOLERANCE_RADIANS;
    boolean flywheelReady =
        flywheelGoalRadiansPerSecond > 0
            && Math.abs(flywheel.velocityRadiansPerSecond - flywheelGoalRadiansPerSecond)
                < FLYWHEEL_TOLERANCE * flywheelGoalRadiansPerSecond;
    return hoodReady && flywheelReady;
  }
  // #endregion

  // #region commands
  /** Keep the hood and flywheel matched to the current shot until interrupted. */
  public Command track(Supplier<ShotCalculator.ShotParameters> shot) {
    return runEnd(
            () -> {
              ShotCalculator.ShotParameters s = shot.get();
              hoodGoalRadians = s.hoodRadians();
              flywheelGoalRadiansPerSecond = s.flywheelRadiansPerSecond();
              hoodIO.setPositionGoal(hoodGoalRadians);
              flywheelIO.setVelocityGoal(flywheelGoalRadiansPerSecond);
            },
            this::stow)
        .withName("Shooter track");
  }

  /** Hood down, flywheel off. */
  public Command stowCommand() {
    return runOnce(this::stow).withName("Shooter stow");
  }
  // #endregion

  private void stow() {
    hoodGoalRadians = HOOD_MIN_RADIANS;
    flywheelGoalRadiansPerSecond = 0.0;
    hoodIO.setPositionGoal(hoodGoalRadians);
    flywheelIO.stop();
  }
}
