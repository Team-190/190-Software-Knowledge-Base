package first.robot;

import first.robot.commands.DriveCommands;
import first.robot.subsystems.drive.Drive;
import first.robot.subsystems.drive.ModuleIO;
import first.robot.subsystems.drive.ModuleIOSim;
import first.robot.subsystems.turret.Turret;
import first.robot.subsystems.turret.TurretIO;
import first.robot.subsystems.turret.TurretIOSim;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

/** Where the robot is assembled: subsystems, controller bindings, and autos. */
public class RobotContainer {
  private final CommandXboxController driver = new CommandXboxController(0);
  private final Drive drive;
  private final Turret turret;

  public RobotContainer() {
    switch (Constants.getMode()) {
      case SIM -> {
        drive = new Drive(new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        turret = new Turret(new TurretIOSim(), drive::getPose, drive::getRobotVelocity);
      }
      default -> {
        drive = new Drive(new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {});
        turret = new Turret(new TurretIO() {}, drive::getPose, drive::getRobotVelocity);
      }
    }
    drive.setPose(new Pose2d(2.0, 4.0, Rotation2d.ZERO));
    configureBindings();
  }

  // #region bindings
  private void configureBindings() {
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(drive, () -> -driver.getLeftY(), () -> -driver.getLeftX(), () -> -driver.getRightX()));
    // The turret tracks the blue hub whenever nothing else is using it.
    turret.setDefaultCommand(turret.aimAt(() -> FieldConstants.BLUE_HUB));
    // Hold X to point straight back instead.
    driver.x().whileTrue(turret.goTo(Rotation2d.k180deg).andThen(Commands.idle(turret)));
  }
  // #endregion

  // #region auto
  /** Drive a slow circle around the hub; the turret should stay locked on the whole way. */
  public Command getAutonomousCommand() {
    return Commands.run(() -> drive.runVelocity(new ChassisVelocities(1.0, 0.0, 0.6)), drive)
        .withName("Circle");
  }
  // #endregion
}
