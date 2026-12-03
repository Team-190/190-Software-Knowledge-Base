package first.robot;

import first.robot.commands.DriveCommands;
import first.robot.subsystems.drive.Drive;
import first.robot.subsystems.drive.ModuleIO;
import first.robot.subsystems.drive.ModuleIOSim;
import first.robot.subsystems.shooter.FlywheelIO;
import first.robot.subsystems.shooter.FlywheelIOSim;
import first.robot.subsystems.shooter.HoodIO;
import first.robot.subsystems.shooter.HoodIOSim;
import first.robot.subsystems.shooter.ShotCalculator;
import first.robot.subsystems.shooter.ShotCalculator.ShotParameters;
import first.robot.subsystems.shooter.Shooter;
import first.robot.subsystems.turret.Turret;
import first.robot.subsystems.turret.TurretIO;
import first.robot.subsystems.turret.TurretIOSim;
import org.littletonrobotics.junction.Logger;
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
  private final Shooter shooter;

  public RobotContainer() {
    switch (Constants.getMode()) {
      case SIM -> {
        drive = new Drive(new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        turret = new Turret(new TurretIOSim(), drive::getPose, drive::getRobotVelocity);
        shooter = new Shooter(new HoodIOSim(), new FlywheelIOSim());
      }
      default -> {
        drive = new Drive(new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {});
        turret = new Turret(new TurretIO() {}, drive::getPose, drive::getRobotVelocity);
        shooter = new Shooter(new HoodIO() {}, new FlywheelIO() {});
      }
    }
    drive.setPose(new Pose2d(2.0, 2.0, Rotation2d.ZERO));
    configureBindings();
  }

  // #region shot
  /** The shot from where the robot is right now. Cheap enough to recompute whenever it's needed. */
  private ShotParameters currentShot() {
    ShotParameters shot = ShotCalculator.calculate(drive.getPose(), drive.getRobotVelocity(), FieldConstants.BLUE_HUB);
    Logger.recordOutput("Shot/DistanceMeters", shot.distanceMeters());
    Logger.recordOutput("Shot/AimPoint", new Pose2d(shot.aimPoint(), Rotation2d.ZERO));
    Logger.recordOutput("Shot/TimeOfFlightSeconds", shot.timeOfFlightSeconds());
    return shot;
  }
  // #endregion

  // #region bindings
  private void configureBindings() {
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(drive, () -> -driver.getLeftY(), () -> -driver.getLeftX(), () -> -driver.getRightX()));
    // The turret aims at the *aim point*, not the hub itself, so moving shots land.
    turret.setDefaultCommand(turret.aimAt(() -> currentShot().aimPoint()));
    // Hold the right trigger to spin up and track the shot; release to stow.
    driver.rightTrigger().whileTrue(shooter.track(this::currentShot));
  }
  // #endregion

  // #region auto
  /** Strafe across the front of the hub with the shooter tracking: watch the aim point lead. */
  public Command getAutonomousCommand() {
    return Commands.deadline(
            Commands.sequence(
                Commands.run(() -> drive.runVelocity(new ChassisVelocities(0.0, 1.5, 0.0)), drive).withTimeout(3.0),
                Commands.runOnce(drive::stop, drive),
                Commands.waitSeconds(1.0)),
            shooter.track(this::currentShot))
        .withName("Strafe and track");
  }
  // #endregion
}
