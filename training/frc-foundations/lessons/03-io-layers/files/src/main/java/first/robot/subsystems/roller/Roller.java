package first.robot.subsystems.roller;

import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;

/** A roller (intake, feeder, ...). It only talks to RollerIO, never to a motor directly. */
public class Roller extends SubsystemBase {
  private final RollerIO io;
  private final RollerIOInputsAutoLogged inputs = new RollerIOInputsAutoLogged();

  public Roller(RollerIO io) {
    this.io = io;
  }

  // #region periodic
  @Override
  public void periodic() {
    // #student 03-io-layers Every loop: refresh the inputs from the IO, then hand them to AdvantageKit (which logs them, or replays them).
    io.updateInputs(inputs);
    // Records every input to the log, or in replay, *reads* them from the log instead.
    Logger.processInputs("Roller", inputs);
    // #else
    // #endstudent
  }
  // #endregion

  // #region commands
  /** Runs the roller at {@code volts} while scheduled, and stops it when interrupted. */
  public Command runVoltage(double volts) {
    // #student 03-io-layers While scheduled, apply the voltage; when it ends, apply 0. Give it a readable name.
    return runEnd(() -> io.setVoltage(volts), () -> io.setVoltage(0.0)).withName("Roller " + volts + "V");
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }
  // #endregion
}
