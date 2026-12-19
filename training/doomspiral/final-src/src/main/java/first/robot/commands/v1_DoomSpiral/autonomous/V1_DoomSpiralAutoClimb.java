package first.robot.commands.v1_DoomSpiral.autonomous;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.path.PathPlannerPath;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.commands.shared.AdjustPathCommand;
import first.robot.commands.shared.DriveCommands;
import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.AutoPaths;
import first.robot.util.BetterAutoChooser;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

public class V1_DoomSpiralAutoClimb {

  public static final BetterAutoChooser.AutoRoutineConfiguration getAutoRoutine(
      SwerveDrive drive,
      Intake intake,
      V1_DoomSpiralShooter shooter,
      V1_DoomSpiralSpindexer spindexer,
      Climber climber) {
    // The paths (and poses) this auto uses

    PathPlannerPath CLIMB = AutoPaths.load("CLIMB");

    AdjustPathCommand followCommand = new AdjustPathCommand(() -> AutoPaths.endPose(CLIMB));

    // #student autos-climb Drive to the tower, deploy the climber, and climb, scoring on the way.
    Command routine =
        Commands.sequence(
            Commands.parallel(
                    Commands.runOnce(
                        () -> V1_DoomSpiralRobotState.resetPose(AutoPaths.startPose(CLIMB))),
                    intake.stopRollerOverride(),
                    shooter.setGoal(
                        V1_DoomSpiralShooterConstants.HoodGoal.SCORE,
                        () -> V1_DoomSpiralRobotState.getScoreVelocity()),
                    Commands.sequence(
                        spindexer.agitateSpindexer().until(shooter::atGoal),
                        spindexer.setVoltage(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE)))
                .withTimeout(3.5),

            // Follow the path

            AutoBuilder.followPath(CLIMB)
                .alongWith(V1_DoomSpiralCompositeCommands.stopShooterCommand(shooter, spindexer)),
            followCommand
                .onlyWhile(
                    () -> {
                      Pose2d currentPose = V1_DoomSpiralRobotState.getGlobalPose();
                      Pose2d targetPose = AutoPaths.endPose(CLIMB);
                      double distanceToTarget =
                          currentPose.getTranslation().getDistance(targetPose.getTranslation());
                      boolean isFinished =
                          distanceToTarget
                              < V1_DoomSpiralConstants.AUTO_CORRECTION_THRESHOLD_METERS;
                      return !isFinished;
                    })
                .withTimeout(3.5),
            climber.setPositionGoal(ClimberGoal.L1_AUTO_POSITION_GOAL),
            DriveCommands.autoAlignPoseCommand(
                    drive,
                    V1_DoomSpiralRobotState::getTowerZonePose,
                    AllianceFlipUtil.apply(new Pose2d(1.055, 3.589, Rotation2d.fromDegrees(90.0))),
                    V1_DoomSpiralConstants.AUTO_ALIGN_CONSTANTS)
                .withTimeout(3.5),
            intake.deploy(),
            Commands.waitSeconds(0.45),
            climber.setVoltage(-3.5),
            Commands.waitUntil(
                () ->
                    climber.getArmPosition().getRadians()
                        <= ClimberGoal.L1_AUTO_POSITION_GOAL_CLIMBED.getPosition().getRadians()),
            climber.stop());
    // #else
    // Command routine = Commands.none();
    // #endstudent

    return new BetterAutoChooser.AutoRoutineConfiguration(
        () -> routine.asProxy(),
        () -> AutoPaths.startPose(CLIMB),
        () ->
            Commands.runOnce(
                () -> {
                  drive.setAutoControllers(
                      Gains.builder()
                          .withPrefix("Drive/Auto/Climb/Translation")
                          .withKP(3.5)
                          .withKD(0.0)
                          .build(),
                      Gains.builder()
                          .withPrefix("Drive/Auto/Climb/Rotation")
                          .withKP(2.0)
                          .withKD(0.0)
                          .build());
                  V1_DoomSpiralRobotState.setAutoTrajectory(CLIMB);
                }));
  }
}
