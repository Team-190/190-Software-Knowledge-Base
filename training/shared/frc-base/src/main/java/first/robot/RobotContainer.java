package first.robot;

import first.robot.commands.DriveCommands;
import first.robot.subsystems.drive.Drive;
import first.robot.subsystems.drive.ModuleIO;
import first.robot.subsystems.drive.ModuleIOSim;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

/** Where the robot is assembled: subsystems, controller bindings, and autos. */
public class RobotContainer {
  private final CommandXboxController driver = new CommandXboxController(0);
  private final Drive drive;

  public RobotContainer() {
    drive =
        switch (Constants.getMode()) {
          case SIM -> new Drive(new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
          // Real robots use ModuleIOTalonFX (see the season's real code); replay uses no IO at all.
          case REAL, REPLAY -> new Drive(new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {});
        };
    // Start in front of the blue alliance wall, facing the field.
    drive.setPose(new Pose2d(2.0, 4.0, Rotation2d.ZERO));
    configureBindings();
  }

  private void configureBindings() {
    // Stick forward is -Y on a gamepad, so negate. Left stick translates, right stick X spins.
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(drive, () -> -driver.getLeftY(), () -> -driver.getLeftX(), () -> -driver.getRightX()));
  }

  public Command getAutonomousCommand() {
    return Commands.none();
  }
}
