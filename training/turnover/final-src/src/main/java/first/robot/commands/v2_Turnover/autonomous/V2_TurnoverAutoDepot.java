package first.robot.commands.v2_Turnover.autonomous;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.path.PathPlannerPath;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.RobotModeTriggers;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.Elastic;
import java.util.function.BooleanSupplier;

public class V2_TurnoverAutoDepot {
  // #region routine
  public static Command getAutoRoutine(
      SwerveDrive drive, Intake intake, V2_TurnoverClopper clopper, V2_TurnoverShooter shooter) {

    PathPlannerPath DEPOT;
    try {
      DEPOT = PathPlannerPath.fromPathFile("DEPOT");
      RobotModeTriggers.autonomous()
          .negate()
          .onTrue(intake.stopRollerOverride().alongWith(intake.deploy()).ignoringDisable(true));

      BooleanSupplier invertScoreLocation = () -> false;
      // #student autos-depot Reset pose and deploy (rollers on), follow the path while holding, stop, then score while squeezing the intake in, and finally set the shooter IDLE.
      return Commands.sequence(
          Commands.runOnce(
                  () ->
                      V2_TurnoverRobotState.resetPose(
                          AllianceFlipUtil.apply(DEPOT.getStartingHolonomicPose().get())))
              .alongWith(
                  intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE), intake.deploy()),
          Commands.deadline(
              AutoBuilder.followPath(DEPOT), V2_TurnoverCompositeCommands.hold(clopper, shooter)),
          drive.runOnce(drive::stop),
          Commands.parallel(
              V2_TurnoverCompositeCommands.scoreOrFeedCommand(
                  shooter, clopper, invertScoreLocation),
              Commands.sequence(
                  Commands.waitSeconds(4.0),
                  intake.stopRollerOverride(),
                  Commands.waitSeconds(.25),
                  intake
                      .setLinkageVoltage(-IntakeConstants.LINKAGE_SLOW_VOLTAGE)
                      .alongWith(intake.stopRollerOverride()),
                  Commands.waitSeconds(1.5),
                  intake.deploy())),
          shooter.setGoal(ShooterGoal.IDLE));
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
  // #endregion
}
