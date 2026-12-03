package first.robot.subsystems.arm;

import static first.robot.subsystems.arm.ArmConstants.*;

import first.robot.subsystems.arm.ArmConstants.ArmGoal;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.mechanism.LoggedMechanism2d;
import org.littletonrobotics.junction.mechanism.LoggedMechanismLigament2d;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.util.Color8Bit;

public class Arm extends SubsystemBase {
  private final ArmIO io;
  private final ArmIOInputsAutoLogged inputs = new ArmIOInputsAutoLogged();
  private ArmGoal goal = ArmGoal.STOW;

  private final LoggedMechanism2d mechanism = new LoggedMechanism2d(1.0, 1.0);
  private final LoggedMechanismLigament2d armLigament =
      mechanism
          .getRoot("Pivot", 0.5, 0.3)
          .append(new LoggedMechanismLigament2d("Arm", LENGTH_METERS, 0, 6, new Color8Bit(255, 160, 0)));

  public Arm(ArmIO io) {
    this.io = io;
  }

  @Override
  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Arm", inputs);
    armLigament.setAngle(Math.toDegrees(inputs.positionRadians));
    Logger.recordOutput("Arm/Mechanism", mechanism);
    Logger.recordOutput("Arm/Goal", goal.name());
    Logger.recordOutput("Arm/AtGoal", atGoal());
  }

  public boolean atGoal() {
    return Math.abs(inputs.positionRadians - goal.radians) < TOLERANCE;
  }

  // #region commands
  public Command goTo(ArmGoal target) {
    return runOnce(
            () -> {
              goal = target;
              io.setPositionGoal(target.radians);
            })
        .andThen(run(() -> {}).until(this::atGoal))
        .withName("Arm to " + target);
  }
  // #endregion
}
