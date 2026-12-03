package first.robot.subsystems.elevator;

import static first.robot.subsystems.elevator.ElevatorConstants.*;

import first.robot.subsystems.elevator.ElevatorConstants.ElevatorPosition;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.mechanism.LoggedMechanism2d;
import org.littletonrobotics.junction.mechanism.LoggedMechanismLigament2d;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.util.Color8Bit;

public class Elevator extends SubsystemBase {
  private final ElevatorIO io;
  private final ElevatorIOInputsAutoLogged inputs = new ElevatorIOInputsAutoLogged();
  private ElevatorPosition position = ElevatorPosition.STOW;

  // #region mechanism
  // A side-view drawing for AdvantageScope's Mechanism tab: a fixed base and a carriage on top.
  private final LoggedMechanism2d mechanism = new LoggedMechanism2d(0.6, 1.6);
  private final LoggedMechanismLigament2d carriage =
      mechanism
          .getRoot("Elevator", 0.3, 0.1)
          .append(new LoggedMechanismLigament2d("Carriage", 0.0, 90, 8, new Color8Bit(200, 30, 30)));
  // #endregion

  public Elevator(ElevatorIO io) {
    this.io = io;
  }

  @Override
  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Elevator", inputs);
    carriage.setLength(inputs.positionMeters);
    Logger.recordOutput("Elevator/Mechanism", mechanism);
    Logger.recordOutput("Elevator/Position", position.name());
    Logger.recordOutput("Elevator/AtGoal", atGoal());
  }

  // #region at-goal
  /** At the *goal*, not just the current setpoint, and within tolerance. */
  public boolean atGoal() {
    return Math.abs(inputs.positionMeters - position.meters) < TOLERANCE_METERS;
  }
  // #endregion

  // #region commands
  /** Move to a named height and finish once there. The elevator holds that height afterward. */
  public Command goTo(ElevatorPosition target) {
    return runOnce(
            () -> {
              position = target;
              io.setPositionGoal(target.meters);
            })
        .andThen(run(() -> {}).until(this::atGoal))
        .withName("Elevator to " + target);
  }
  // #endregion

  public double getHeightMeters() {
    return inputs.positionMeters;
  }
}
