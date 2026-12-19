package first.robot.v3_Horse.commands;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.util.AllianceFlipUtil;
import first.robot.v3_Horse.V3_HorseConstants;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.V3_HorseRobotState.FixedShots;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntake;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooter;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import java.util.function.Consumer;
import java.util.function.Supplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

public class V3_HorseCompositeCommands {

  public static Command resetHeading(
      SwerveDrive drive,
      Consumer<Pose2d> resetHeadingConsumer,
      Supplier<Translation2d> currentRobotTranslation) {
    return Commands.runOnce(
            () -> {
              resetHeadingConsumer.accept(
                  new Pose2d(
                      currentRobotTranslation.get(), AllianceFlipUtil.apply(new Rotation2d())));
            })
        .ignoringDisable(true);
  }

  public static Command updateCurrentLimits(
      SwerveDrive drive, double driveCurrentLimit, double turnCurrentLimit) {
    return Commands.runOnce(() -> drive.updateCurrentLimits(driveCurrentLimit, turnCurrentLimit))
        .ignoringDisable(true);
  }

  // #region intake-commands
  public static Command deployIntake(V3_HorseIntake intake) {
    // #student 36-intake-composites Extend the intake with the rollers idling, both at once.
    return Commands.parallel(
        intake.setExtensionState(ExtensionState.INTAKE), intake.setRollerState(RollerState.IDLE));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command intakeCollect(V3_HorseIntake intake) {
    // #student 36-intake-composites Extend the intake and run the rollers inward, both at once.
    return Commands.parallel(
        intake.setExtensionState(ExtensionState.INTAKE), intake.setRollerState(RollerState.INTAKE));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command intakeStow(V3_HorseIntake intake) {
    // #student 36-intake-composites Stow the intake with the rollers idling.
    return Commands.parallel(
        intake.setExtensionState(ExtensionState.STOW), intake.setRollerState(RollerState.IDLE));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command intakeSpit(V3_HorseIntake intake, V3_HorseRollerFloor rollerfloor) {
    // #student 37-intake-spit Spit fuel out: extend, rollers outward, and run the roller floor backward (override voltage, negated).
    return Commands.parallel(
        intake.setExtensionState(ExtensionState.INTAKE),
        intake.setRollerState(RollerState.EXTAKE),
        rollerfloor.setState(RollerFloorState.OVERRIDE),
        Commands.runOnce(
            () ->
                rollerfloor.setOverrideRollerFloorVoltage(
                    V3_HorseRollerFloorConstants.ROLLER_FLOOR_RUN_VOLTAGE.times(-1))));
    // #else
    // return Commands.none();
    // #endstudent
  }
  // #endregion

  public static Command autoScoreOrFeed(
      SwerveDrive drive,
      V3_HorseRollerFloor rollerFloor,
      V3_HorseShooter shooter,
      V3_HorseIntake intake,
      double seconds) {
    // #student 42-auto-score For autos: aim at the hub and score or feed, but give up after `seconds`.
    return Commands.race(
        V3_HorseDriveCommands.aimAtHub(drive, V3_HorseConstants.DRIVE_CONSTANTS),
        scoreOrFeedCommand(rollerFloor, shooter, intake),
        Commands.waitSeconds(seconds));
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Spins up for score or feed, thxen runs the roller floor once the shooter and heading are ready.
   */
  public static Command scoreOrFeedCommand(
      V3_HorseRollerFloor rollerFloor, V3_HorseShooter shooter, V3_HorseIntake intake) {
    // #student 39-score-or-feed Spin up for SCORE (in the alliance zone) or FEED; once ready and aimed, run the floor and squish the intake.
    return Commands.parallel(
        shooter.setGoal(
            () -> (V3_HorseRobotState.isInAllianceZone() ? ShooterGoal.SCORE : ShooterGoal.FEED)),
        Commands.sequence(
            Commands.waitUntil(() -> shooter.atGoal() && isAimedForShot()),
            rollerFloor.setState(RollerFloorState.RUN),
            intake.squishIntake()));
    // #else
    // return Commands.none();
    // #endstudent
  }

  /** Whether the robot is turned close enough to the aim angle to shoot. */
  public static boolean isAimedForShot() {
    // #student 38-aimed-for-shot Is the robot heading close enough to the aim angle? (There is a helper in V3_HorseDriveCommands.)
    return V3_HorseDriveCommands.atAngle(
        V3_HorseRobotState.getHeading(), V3_HorseRobotState.getAimAngle());
    // #else
    // return false;
    // #endstudent
  }

  public static Command stopShooter(V3_HorseRollerFloor rollerFloor, V3_HorseShooter shooter) {
    // #student 40-stop-shooter Stop the shooter and the roller floor together.
    return Commands.parallel(
        shooter.setGoal(ShooterGoal.STOP), rollerFloor.setState(RollerFloorState.STOP));
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Holds the fixed robot heading while spinning up, then runs the roller floor once the shooter
   * and heading are ready.
   */
  public static Command fixedShotCommand(
      SwerveDrive drive,
      V3_HorseRollerFloor rollerFloor,
      V3_HorseShooter shooter,
      V3_HorseIntake intake,
      FixedShots fixedShot) {
    // #student 41-fixed-shot Run a fixed shot: set it, wait until ready plus 1 s, then feed.
    return Commands.parallel(
        Commands.sequence(
            shooter.runFixedShot(fixedShot),
            Commands.waitUntil(() -> shooter.atGoal()),
            Commands.waitSeconds(1),
            rollerFloor.setState(RollerFloorState.RUN),
            intake.squishIntake()));
    // #else
    // return Commands.none();
    // #endstudent
  }
}
