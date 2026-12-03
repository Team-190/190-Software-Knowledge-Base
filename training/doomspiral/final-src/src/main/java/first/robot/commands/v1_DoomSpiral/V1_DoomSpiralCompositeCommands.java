package first.robot.commands.v1_DoomSpiral;

import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.commands.shared.DriveCommands;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState.FixedShotParameters;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.command.ContinuousConditionalCommand;

public class V1_DoomSpiralCompositeCommands {

  public static Command feedCommand(
      V1_DoomSpiralShooter shooter, V1_DoomSpiralSpindexer spindexer) {
    // #student composite-feed Spin up for FEED (speed from RobotState) until ready, then run the spindexer.
    return shooter
        .setGoal(HoodGoal.FEED, V1_DoomSpiralRobotState::getFeedVelocity)
        .until(shooter::atGoal)
        .andThen(spindexer.setVoltage(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command scoreCommand(
      V1_DoomSpiralShooter shooter, Intake intake, V1_DoomSpiralSpindexer spindexer) {
    // #student composite-score Stop the roller override, set SCORE (keep updating), and run the spindexer only when ready and aimed; agitate it otherwise.
    return Commands.parallel(
        intake.stopRollerOverride(),
        shooter.setGoal(HoodGoal.SCORE, () -> V1_DoomSpiralRobotState.getScoreVelocity()),
        new ContinuousConditionalCommand(
            spindexer.setVoltage(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE),
            spindexer.agitateSpindexer(),
            () ->
                shooter.atGoal()
                    && DriveCommands.atAngle(
                        V1_DoomSpiralRobotState.getHeading(),
                        V1_DoomSpiralRobotState.getRobotToHubAngle())));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command stopShooterCommand(
      V1_DoomSpiralShooter shooter, V1_DoomSpiralSpindexer spindexer) {
    // #student composite-stop Hood to STOW, spindexer to 0 V, flywheel stopped, together.
    return Commands.parallel(
        shooter.setHoodGoal(HoodGoal.STOW), spindexer.setVoltage(0), shooter.stopFlywheel());
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command fixedShotCommand(
      SwerveDrive drive,
      V1_DoomSpiralShooter shooter,
      V1_DoomSpiralSpindexer spindexer,
      Intake intake,
      FixedShotParameters shotParameters) {
    // #student composite-fixed-shot Stop the roller override; turn to the shot angle, set the flywheel and hood, agitate, until ready; then feed.
    return Commands.sequence(
        intake.stopRollerOverride(),
        Commands.parallel(
                DriveCommands.rotateToAngle(
                    drive,
                    V1_DoomSpiralConstants.DRIVE_CONSTANTS,
                    V1_DoomSpiralRobotState::getHeading,
                    () -> AllianceFlipUtil.apply(shotParameters.robotAngle())),
                shooter.setFlywheelGoal(shotParameters.flywheelSpeed()),
                shooter.setOverrideHoodGoal(shotParameters.hoodAngle()),
                spindexer.agitateSpindexer())
            .until(shooter::atGoal),
        spindexer.setVoltage(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command deployClimber(Intake intake, Climber climber) {
    // #student composite-climber Stow the intake first, then (together) finish stowing and raise the climber to L1 with gain slot ZERO.
    return Commands.sequence(
        intake.stow(),
        Commands.parallel(
            Commands.sequence(intake.stopCollect()),
            climber.setPositionGoal(ClimberGoal.L1_POSITION_GOAL.getPosition(), GainSlot.ZERO)));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command unClimbPostAuto(Intake intake, Climber climber) {
    // #student composite-climber After auto: stow the intake and move the climber to UNCLIMB, together.
    return Commands.parallel(
        intake.stow(), climber.setPositionGoal(ClimberGoal.UNCLIMB.getPosition(), GainSlot.ZERO));
    // #else
    // return Commands.none();
    // #endstudent
  }
}
