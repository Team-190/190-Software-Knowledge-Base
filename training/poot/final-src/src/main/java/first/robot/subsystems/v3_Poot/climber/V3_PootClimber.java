package first.robot.subsystems.v3_Poot.climber;

import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.RobotState;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;

public class V3_PootClimber extends SubsystemBase {
  private final V3_PootClimberIO io;
  private final V3_PootClimberIOInputsAutoLogged inputs;
  private final GenericRoller roller;

  @AutoLogOutput(key = "Climber/override")
  private boolean override;

  @AutoLogOutput(key = "Climber/isClimbed")
  private boolean isClimbed;

  public V3_PootClimber(V3_PootClimberIO io, GenericRollerIO rollerIO) {
    setName("Climber");
    this.io = io;
    roller = new GenericRoller(rollerIO, this, V3_PootClimberConstants.ROLLER_CONSTANTS, "");
    inputs = new V3_PootClimberIOInputsAutoLogged();

    isClimbed = false;

    override = false;
  }

  @Override
  public void periodic() {
    io.updateInputs(inputs);

    Logger.processInputs("Climber", inputs);

    // #student poot-climber-climbed The climb is done once the winch has wound past CLIMBER_CLIMBED_RADIANS (it counts down).
    isClimbed =
        inputs.deploymentPositionRadians <= V3_PootClimberConstants.CLIMBER_CLIMBED_RADIANS;
    // #else
    // isClimbed = false;
    // #endstudent

    if (RobotState.isClimberReady()) {
      roller.setVoltageGoal(Volts.of(-12));
    }
    roller.periodic();

  }

  /**
   * Creates a command to set the voltage of the climber deployment motor.
   *
   * @param volts The voltage to set.
   * @return A command to set the voltage.
   */
  public Command setDeploymentVoltage(double volts) {
    return Commands.run(() -> io.setDeploymentVoltage(volts));
  }

  /**
   * Creates a command to set the voltage of the climber roller motor.
   *
   * @param volts The voltage to set.
   * @return A command to set the voltage.
   */
  public Command setRollerVoltage(double volts) {
    return Commands.run(() -> roller.setVoltageGoal(Volts.of(volts)));
  }

  /**
   * Creates a command to release the climber. The climber is released by applying voltage until the
   * position is greater than or equal to 20 radians.
   *
   * @return A command to release the climber.
   */
  public Command releaseClimber() {
    // #student poot-climber-release Spin the roller out and let the winch unwind slowly until deployed (or overridden); then mark the climber ready.
    return Commands.sequence(
        Commands.runOnce(() -> roller.setVoltageGoal(Volts.of(12))),
        this.runEnd(() -> io.setDeploymentVoltage(-1), () -> io.setDeploymentVoltage(0))
            .until(
                () ->
                    inputs.deploymentPositionRadians
                            <= V3_PootClimberConstants.CLIMBER_CLIMBED_DEPLOYED_RADIANS
                        || override)
            .finallyDo(() -> RobotState.setClimberReady(true)));
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Creates a command to winch the climber. The climber is winched by applying voltage until the
   * climb is complete.
   *
   * @return A command to winch the climber.
   */
  public Command winchClimber() {
    // #student poot-climber-winch Stop the roller and wind the winch at full voltage until climbed.
    return Commands.parallel(
        Commands.runOnce(() -> roller.setVoltageGoal(Volts.of(0))),
        Commands.runEnd(() -> io.setDeploymentVoltage(-12), () -> io.setDeploymentVoltage(0))
            .until(() -> isClimbed));
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Creates a command to manually winch the climber with a lower voltage.
   *
   * @return A command to manually winch the climber.
   */
  public Command winchClimberManual() {
    return Commands.parallel(
        Commands.runOnce(() -> roller.setVoltageGoal(Volts.of(0))),
        this.runEnd(() -> io.setDeploymentVoltage(-12.0), () -> io.setDeploymentVoltage(0)));
  }

  /**
   * Creates a command to override the climber deployment readiness check.
   *
   * @param override True to override, false otherwise.
   * @return A command to set the override.
   */
  public Command manualDeployOverride(boolean override) { // set using debug board button
    return Commands.runOnce(() -> this.override = override);
  }
}
