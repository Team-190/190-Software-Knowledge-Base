package first.robot;

import first.robot.subsystems.roller.Roller;
import first.robot.subsystems.roller.RollerIO;
import first.robot.subsystems.roller.RollerIOSim;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;

/** Where the robot is assembled: subsystems, controller bindings, and autos. */
public class RobotContainer {
  private final CommandXboxController driver = new CommandXboxController(0);
  private final Roller roller;

  public RobotContainer() {
    // #region io-selection
    // #student 03-io-layers Pick the IO for each mode: the physics sim in SIM; an empty RollerIO (no hardware) in REAL for now and in REPLAY.
    roller =
        switch (Constants.getMode()) {
          case SIM -> new Roller(new RollerIOSim());
          // Real hardware IO (e.g. RollerIOTalonFX) comes in the season tracks.
          case REAL -> new Roller(new RollerIO() {});
          // Replay: no hardware at all, inputs come from the log.
          case REPLAY -> new Roller(new RollerIO() {});
        };
    // #else
    // roller = new Roller(new RollerIO() {});
    // #endstudent
    // #endregion
    configureBindings();
  }

  private void configureBindings() {}

  public Command getAutonomousCommand() {
    // #student 03-io-layers Auto: run the roller at 6 V for 2 seconds.
    return roller.runVoltage(6.0).withTimeout(2.0);
    // #else
    // return Commands.none();
    // #endstudent
  }
}
