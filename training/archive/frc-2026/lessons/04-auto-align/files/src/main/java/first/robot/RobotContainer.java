package first.robot;

import first.robot.commands.AutoAlignCommand;
import first.robot.commands.CompositeCommands;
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
import first.robot.subsystems.spindexer.Spindexer;
import first.robot.subsystems.spindexer.SpindexerIO;
import first.robot.subsystems.spindexer.SpindexerIOSim;
import first.robot.subsystems.turret.Turret;
import first.robot.subsystems.turret.TurretIO;
import first.robot.subsystems.turret.TurretIOSim;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

/** Where the robot is assembled: subsystems, controller bindings, and autos. */
public class RobotContainer {
  private final CommandXboxController driver = new CommandXboxController(0);
  private final Drive drive;
  private final Turret turret;
  private final Shooter shooter;
  private final Spindexer spindexer;
  private SpindexerIOSim spindexerSim; // only in SIM, for the reload button

  private int made = 0;
  private int missed = 0;

  public RobotContainer() {
    switch (Constants.getMode()) {
      case SIM -> {
        drive = new Drive(new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        turret = new Turret(new TurretIOSim(), drive::getPose, drive::getRobotVelocity);
        shooter = new Shooter(new HoodIOSim(), new FlywheelIOSim());
        spindexerSim = new SpindexerIOSim();
        spindexer = new Spindexer(spindexerSim);
      }
      default -> {
        drive = new Drive(new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {}, new ModuleIO() {});
        turret = new Turret(new TurretIO() {}, drive::getPose, drive::getRobotVelocity);
        shooter = new Shooter(new HoodIO() {}, new FlywheelIO() {});
        spindexer = new Spindexer(new SpindexerIO() {});
      }
    }
    drive.setPose(new Pose2d(2.0, 2.0, Rotation2d.ZERO));

    // #region scoring
    // A fuel that leaves while the shot is ready counts as made. Anything else is a miss.
    spindexer.setOnLaunch(
        () -> {
          if (shooter.isReady() && turret.atGoal()) made++;
          else missed++;
          Logger.recordOutput("Score/Made", made);
          Logger.recordOutput("Score/Missed", missed);
        });
    // #endregion
    configureBindings();
  }

  private ShotParameters currentShot() {
    ShotParameters shot = ShotCalculator.calculate(drive.getPose(), drive.getRobotVelocity(), FieldConstants.BLUE_HUB);
    Logger.recordOutput("Shot/DistanceMeters", shot.distanceMeters());
    Logger.recordOutput("Shot/AimPoint", new Pose2d(shot.aimPoint(), Rotation2d.ZERO));
    return shot;
  }

  // #region bindings
  private void configureBindings() {
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(drive, () -> -driver.getLeftY(), () -> -driver.getLeftX(), () -> -driver.getRightX()));
    turret.setDefaultCommand(turret.aimAt(() -> currentShot().aimPoint()));
    // Hold the right trigger to score.
    driver.rightTrigger().whileTrue(CompositeCommands.score(shooter, turret, spindexer, this::currentShot));
    // #region align-bindings
    // Hold A to drive to the shooting spot in front of the hub; B for the spot to its left.
    driver.a().whileTrue(new AutoAlignCommand(drive, () -> FieldConstants.HUB_FRONT_SPOT));
    driver.b().whileTrue(new AutoAlignCommand(drive, () -> FieldConstants.HUB_LEFT_SPOT));
    // #endregion
    // Y refills the sim hopper so you can practice again.
    driver.y().onTrue(Commands.runOnce(() -> {
      if (spindexerSim != null) spindexerSim.reload();
    }));
  }
  // #endregion

  // #region auto
  /** Drive to the spot in front of the hub, score everything, then line up at the left spot. */
  public Command getAutonomousCommand() {
    return Commands.sequence(
            new AutoAlignCommand(drive, () -> FieldConstants.HUB_FRONT_SPOT),
            CompositeCommands.score(shooter, turret, spindexer, this::currentShot)
                .until(() -> spindexer.getFuelCount() == 0),
            new AutoAlignCommand(drive, () -> FieldConstants.HUB_LEFT_SPOT))
        .withName("Align, score, align");
  }
  // #endregion
}
