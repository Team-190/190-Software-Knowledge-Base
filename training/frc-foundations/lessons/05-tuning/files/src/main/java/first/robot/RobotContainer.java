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
    roller =
        switch (Constants.getMode()) {
          case SIM -> new Roller(new RollerIOSim());
          // Real hardware IO (e.g. RollerIOTalonFX) comes in the season tracks.
          case REAL -> new Roller(new RollerIO() {});
          // Replay: no hardware at all, inputs come from the log.
          case REPLAY -> new Roller(new RollerIO() {});
        };
    configureBindings();
  }

  private void configureBindings() {
    // Hold A to intake, hold B to spit out. whileTrue cancels the command on release.
    driver.a().whileTrue(roller.runVoltage(8.0));
    driver.b().whileTrue(roller.runVoltage(-6.0));
  }

  // #region auto
  /** A tuning routine: step between two speeds so you can watch the response in AdvantageScope. */
  public Command getAutonomousCommand() {
    // #student 05-tuning Forever: 100 rad/s for 2 s, then 150 rad/s for 2 s. Name it "Velocity steps".
    return Commands.repeatingSequence(
            roller.runVelocity(100.0).withTimeout(2.0), roller.runVelocity(150.0).withTimeout(2.0))
        .withName("Velocity steps");
    // #else
    // return Commands.none();
    // #endstudent
  }
  // #endregion
}
