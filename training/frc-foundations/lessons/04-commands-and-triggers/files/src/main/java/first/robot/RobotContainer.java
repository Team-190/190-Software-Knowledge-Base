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
    roller =
        switch (Constants.getMode()) {
          case SIM -> new Roller(new RollerIOSim());
          // Real hardware IO (e.g. RollerIOTalonFX) comes in the season tracks.
          case REAL -> new Roller(new RollerIO() {});
          // Replay: no hardware at all, inputs come from the log.
          case REPLAY -> new Roller(new RollerIO() {});
        };
    // #endregion
    configureBindings();
  }

  // #region bindings
  private void configureBindings() {
    // #student 04-commands-and-triggers Hold A: intake at 8 V. Hold B: spit at -6 V. Both stop on release.
    // Hold A to intake, hold B to spit out. whileTrue cancels the command on release.
    driver.a().whileTrue(roller.runVoltage(8.0));
    driver.b().whileTrue(roller.runVoltage(-6.0));
    // #else
    // #endstudent
  }
  // #endregion

  // #region auto
  /** Intake for 1.5 s, pause, then eject for 1 s. */
  public Command getAutonomousCommand() {
    // #student 04-commands-and-triggers Intake 1.5 s at 8 V, wait 0.5 s, eject 1 s at -6 V, in order. Name it "Intake then eject".
    return Commands.sequence(
            roller.runVoltage(8.0).withTimeout(1.5),
            Commands.waitSeconds(0.5),
            roller.runVoltage(-6.0).withTimeout(1.0))
        .withName("Intake then eject");
    // #else
    // return Commands.none();
    // #endstudent
  }
  // #endregion
}
