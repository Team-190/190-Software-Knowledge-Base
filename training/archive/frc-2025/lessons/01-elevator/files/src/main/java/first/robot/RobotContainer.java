package first.robot;

import first.robot.commands.DriveCommands;
import first.robot.subsystems.drive.Drive;
import first.robot.subsystems.drive.ModuleIO;
import first.robot.subsystems.drive.ModuleIOSim;
import first.robot.subsystems.elevator.Elevator;
import first.robot.subsystems.elevator.ElevatorConstants.ElevatorPosition;
import first.robot.subsystems.elevator.ElevatorIO;
import first.robot.subsystems.elevator.ElevatorIOSim;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

/** Where the robot is assembled: subsystems, controller bindings, and autos. */
public class RobotContainer {
  private final CommandXboxController driver = new CommandXboxController(0);
  private final Drive drive;
  private final Elevator elevator;

  public RobotContainer() {
    switch (Constants.getMode()) {
      case SIM -> {
        drive = new Drive(new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        elevator = new Elevator(new ElevatorIOSim());
      }
      default -> {
        drive = new Drive(new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {});
        elevator = new Elevator(new ElevatorIO() {});
      }
    }
    drive.setPose(new Pose2d(3.0, 4.0, Rotation2d.ZERO));
    configureBindings();
  }

  // #region bindings
  private void configureBindings() {
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(drive, () -> -driver.getLeftY(), () -> -driver.getLeftX(), () -> -driver.getRightX()));
    // The same buttons Poot's operator used: A/X/B/Y for L1-ish/L2/L3/L4. Here A stows.
    driver.a().onTrue(elevator.goTo(ElevatorPosition.STOW));
    driver.x().onTrue(elevator.goTo(ElevatorPosition.L2));
    driver.b().onTrue(elevator.goTo(ElevatorPosition.L3));
    driver.y().onTrue(elevator.goTo(ElevatorPosition.L4));
  }
  // #endregion

  // #region auto
  /** Visit every level and come back down, pausing at each. */
  public Command getAutonomousCommand() {
    return Commands.sequence(
            elevator.goTo(ElevatorPosition.L2), Commands.waitSeconds(0.5),
            elevator.goTo(ElevatorPosition.L4), Commands.waitSeconds(0.5),
            elevator.goTo(ElevatorPosition.L3), Commands.waitSeconds(0.5),
            elevator.goTo(ElevatorPosition.STOW))
        .withName("Elevator tour");
  }
  // #endregion
}
