package first.robot.commands.v2_Turnover.autonomous;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.path.PathPlannerPath;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.RobotModeTriggers;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.commands.shared.AdjustPathCommand;
import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.Elastic;
import first.robot.util.command.AutoCommandBuilder;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;

public class V2_TurnoverAutoFollowFeedMiddleRight {
  public static Command getAutoRoutine(
      SwerveDrive drive,
      Intake intake,
      V2_TurnoverClopper clopper,
      V2_TurnoverShooter shooter,
      Supplier<AdjustPathCommand.PathAdjustmentMode[]> pathAdjustmentModeSupplier) {

    try {
      PathPlannerPath FOLLOW_1 = PathPlannerPath.fromPathFile("FOLLOW_FEED_1").mirrorPath();
      PathPlannerPath FOLLOW_2 = PathPlannerPath.fromPathFile("FOLLOW_FEED_MIDDLE_2").mirrorPath();
      AdjustPathCommand adjustPathCommand1 =
          new AdjustPathCommand(
              () -> FOLLOW_1.getPathPoses().get(FOLLOW_1.getPathPoses().size() - 1),
              0,
              pathAdjustmentModeSupplier);
      AdjustPathCommand adjustPathCommand2 =
          new AdjustPathCommand(
              () -> FOLLOW_2.getPathPoses().get(FOLLOW_2.getPathPoses().size() - 1),
              0,
              pathAdjustmentModeSupplier);

      RobotModeTriggers.autonomous()
          .negate()
          .onTrue(intake.stopRollerOverride().alongWith(intake.deploy()).ignoringDisable(true));
      BooleanSupplier invertScoreLocation = () -> false;
      // #student autos-feed Feeding autos: follow the path while feeding fuel to your side, then score.
      return Commands.sequence(
          Commands.runOnce(
              () ->
                  V2_TurnoverRobotState.resetPose(
                      AllianceFlipUtil.apply(FOLLOW_1.getStartingHolonomicPose().get()))),
          intake.deploy(),
          AutoCommandBuilder.sequence(
              AutoBuilder.followPath(FOLLOW_1), AutoBuilder.followPath(FOLLOW_2)),
          V2_TurnoverCompositeCommands.scoreOrFeedCommand(shooter, clopper, invertScoreLocation));
      // #else
      // return Commands.none();
      // #endstudent

    } catch (Exception e) {
      e.printStackTrace();
      return Commands.runOnce(
              () ->
                  Elastic.sendNotification(
                      new Elastic.Notification(
                          Elastic.NotificationLevel.ERROR,
                          "Failed to load auto path",
                          e.getMessage())))
          .ignoringDisable(true);
    }
  }
}
