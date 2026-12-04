package first.robot;

import first.robot.commands.DriveCommands;
import first.robot.subsystems.arm.Arm;
import first.robot.subsystems.arm.ArmConstants.ArmGoal;
import first.robot.subsystems.arm.ArmIO;
import first.robot.subsystems.arm.ArmIOSim;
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
  private final Arm arm;

  public RobotContainer() {
    switch (Constants.getMode()) {
      case SIM -> {
        drive = new Drive(new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        arm = new Arm(new ArmIOSim());
      }
      default -> {
        drive = new Drive(new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {});
        arm = new Arm(new ArmIO() {});
      }
    }
    drive.setPose(new Pose2d(2.0, 5.5, Rotation2d.ZERO));
    configureBindings();
  }

  // #region bindings
  private void configureBindings() {
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(drive, () -> -driver.getLeftY(), () -> -driver.getLeftX(), () -> -driver.getRightX()));
    driver.a().onTrue(arm.goTo(ArmGoal.STOW));
    driver.x().onTrue(arm.goTo(ArmGoal.SUBWOOFER));
    driver.y().onTrue(arm.goTo(ArmGoal.AMP));
  }
  // #endregion

  /** Swing through every goal and back to stow. */
  public Command getAutonomousCommand() {
    return Commands.sequence(
            arm.goTo(ArmGoal.EJECT), Commands.waitSeconds(0.5),
            arm.goTo(ArmGoal.SUBWOOFER), Commands.waitSeconds(0.5),
            arm.goTo(ArmGoal.PREAMP), Commands.waitSeconds(0.5),
            arm.goTo(ArmGoal.AMP), Commands.waitSeconds(0.5),
            arm.goTo(ArmGoal.STOW))
        .withName("Arm tour");
  }
}
