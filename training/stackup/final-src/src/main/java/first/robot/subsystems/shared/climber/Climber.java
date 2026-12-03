package first.robot.subsystems.shared.climber;

import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.system.Timer;

public class Climber extends SubsystemBase {
  private final ClimberIO io;
  private final ClimberIOInputsAutoLogged inputs;

  @AutoLogOutput(key = "Climber/trustRedundantSwitchOne")
  private boolean trustRedundantSwitchOne;

  private Timer redundantSwitchesTimer;

  @AutoLogOutput(key = "Climber/trustRedundantSwitchTwo")
  private boolean trustRedundantSwitchTwo;

  private Timer redundantTrustTimer;

  @AutoLogOutput(key = "Climber/override")
  private boolean override;

  @AutoLogOutput(key = "Climber/isClimbed")
  private boolean isClimbed;

  /**
   * Creates a new Climber subsystem.
   *
   * @param io The I/O interface for the climber.
   */
  public Climber(ClimberIO io) {
    this.io = io;
    inputs = new ClimberIOInputsAutoLogged();

    isClimbed = false;

    redundantSwitchesTimer = new Timer();
    trustRedundantSwitchOne = true;

    redundantTrustTimer = new Timer();
    trustRedundantSwitchTwo = true;

    override = false;
  }

  /**
   * Periodic function for the climber subsystem.
   *
   * <p>Updates the inputs for the climber, processes the inputs, logs the state of the climber, and
   * records the total time taken by the periodic function.
   */
  @Override
  public void periodic() {
    io.updateInputs(inputs);

    Logger.processInputs("Climber", inputs);

    Logger.recordOutput("Climber/redundantSwitchesTimer", redundantSwitchesTimer.get());
    Logger.recordOutput("Climber/redundantTrustTimer", redundantTrustTimer.get());
    Logger.recordOutput("Climber/Ready", climberReady());

    isClimbed = io.isClimbed();
  }

  /**
   * Checks if the climber is ready to be deployed. This is determined by the state of two redundant
   * switches. It includes logic to handle disagreements between the switches and a delay to ensure
   * they are consistently pressed.
   *
   * @return True if the climber is ready, false otherwise.
   */
  public boolean climberReady() {
    // #student reef-climber-ready Ready when both redundant switches agree long enough (or one, if the other is not trusted). Read the lesson: there are bugs here.
    if (override) {
      return true;
    }
    if (inputs.redundantSwitchOne != inputs.redundantSwitchOne) {
      redundantTrustTimer.start();
      trustRedundantSwitchOne = false;
      trustRedundantSwitchTwo = false;
      if (redundantTrustTimer.hasElapsed(
          ClimberConstants.CLIMBER_TIMING_CONFIG.REDUNDANCY_TRUSTING_TIMEOUT_SECONDS())) {
        if (inputs.redundantSwitchOne) {
          trustRedundantSwitchOne = true;
        } else if (inputs.redundantSwitchOne) {
          trustRedundantSwitchTwo = true;
        }
      }
    } else {
      trustRedundantSwitchOne = true;
      trustRedundantSwitchTwo = true;
      redundantTrustTimer.reset();
    }

    if (inputs.redundantSwitchOne && inputs.redundantSwitchOne) {
      redundantSwitchesTimer.start();
    } else {
      redundantSwitchesTimer.reset();
    }

    if (trustRedundantSwitchOne && trustRedundantSwitchTwo) {
      return inputs.redundantSwitchOne
          && inputs.redundantSwitchTwo
          && redundantSwitchesTimer.hasElapsed(
              ClimberConstants.CLIMBER_TIMING_CONFIG.REDUNDANCY_DELAY_SECONDS());
    } else if (trustRedundantSwitchOne) {
      return inputs.redundantSwitchOne;
    } else if (trustRedundantSwitchTwo) {
      return inputs.redundantSwitchTwo;
    } else {
      return false;
    }
    // #else
    // return override;
    // #endstudent
  }

  /**
   * Creates a command to set the voltage of the climber motor.
   *
   * @param volts The voltage to set.
   * @return A command to set the voltage.
   */
  public Command setVoltage(double volts) {
    return Commands.run(() -> io.setVoltage(volts));
  }

  /**
   * Creates a command to release the climber. The climber is released by applying voltage until the
   * position is greater than or equal to 20 radians.
   *
   * @return A command to release the climber.
   */
  public Command releaseClimber() {
    // #student reef-climber-release Unwind the winch slowly until it has turned 20 radians.
    return this.runEnd(() -> io.setVoltage(1), () -> io.setVoltage(0))
        .until(() -> inputs.positionRadians >= 20);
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
    // #student reef-climber-winch Wind the winch at full voltage until climbed.
    return Commands.runEnd(() -> io.setVoltage(12), () -> io.setVoltage(0)).until(() -> isClimbed);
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
    return this.runEnd(() -> io.setVoltage(4), () -> io.setVoltage(0));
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
