package first.robot.commands.v1_DoomSpiral.autonomous;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.path.PathPlannerPath;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.commands.shared.AdjustPathCommand;
import first.robot.commands.shared.AdjustPathCommand.PathAdjustmentMode;
import first.robot.commands.shared.DriveCommands;
import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.BetterAutoChooser;
import first.robot.util.Elastic;
import java.util.function.Supplier;
import org.littletonrobotics.junction.networktables.LoggedNetworkBoolean;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

public class V1_DoomSpiralAutoRightTrenchSimple {
  private static boolean RETURN_TO_MID = false;

  public static final BetterAutoChooser.AutoRoutineConfiguration getAutoRoutine(
      SwerveDrive drive,
      Intake intake,
      V1_DoomSpiralShooter shooter,
      V1_DoomSpiralSpindexer spindexer,
      LoggedNetworkBoolean returnToMid,
      Supplier<PathAdjustmentMode[]> pathAdjustmentModeSupplier) {

    // The paths (and poses) this auto uses

    // Choreo's RIGHT_TRENCH_SIMPLE never moved: it was only this starting pose.
    Pose2d RIGHT_TRENCH_SIMPLE = new Pose2d(4.44125, 0.40654, Rotation2d.fromDegrees(90.0));

    PathPlannerPath V1_SIMPLE;
    try {
      V1_SIMPLE = PathPlannerPath.fromPathFile("V1_SIMPLE").mirrorPath();
    } catch (Exception e) {
      e.printStackTrace();
      Elastic.sendNotification(
          new Elastic.Notification(
              Elastic.NotificationLevel.ERROR, "Failed to load V1_SIMPLE path", e.getMessage()));
      V1_SIMPLE = null;
    }

    final PathPlannerPath V1_SIMPLE_PATH = V1_SIMPLE;

    PathPlannerPath RIGHT_RETURN_PP;
    try {
      RIGHT_RETURN_PP = PathPlannerPath.fromPathFile("V1_RETURN").mirrorPath();
    } catch (Exception e) {
      e.printStackTrace();
      Elastic.sendNotification(
          new Elastic.Notification(
              Elastic.NotificationLevel.ERROR, "Failed to load V1_RETURN path", e.getMessage()));
      RIGHT_RETURN_PP = null;
    }

    final PathPlannerPath LEFT_RETURN_PATH = RIGHT_RETURN_PP;

    V1_DoomSpiralAutoTrajectoryCache.GO_BACK_TRIGGER.onTrue(
        Commands.runOnce(() -> RETURN_TO_MID = returnToMid.get()));

    AdjustPathCommand followCommand =
        new AdjustPathCommand(
            () -> AllianceFlipUtil.apply(RIGHT_TRENCH_SIMPLE), 0, pathAdjustmentModeSupplier);

    // #student autos-trench-simple Build the routine: reset the pose to the start, deploy, run the trench path(s), then score while aiming (read the poses and paths above).
    Command routine =
        Commands.sequence(

            // Reset the RETURN_TO_MID flag

            Commands.runOnce(() -> RETURN_TO_MID = false),

            // Set the inital pose

            Commands.runOnce(
                () ->
                    V1_DoomSpiralRobotState.resetPose(AllianceFlipUtil.apply(RIGHT_TRENCH_SIMPLE))),

            // Deploy the intake

            intake
                .deploy()
                .alongWith(intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE)),

            // Follow the path
            followCommand.onlyWhile(
                () -> {
                  Pose2d currentPose = V1_DoomSpiralRobotState.getGlobalPose();
                  Pose2d targetPose = AllianceFlipUtil.apply(RIGHT_TRENCH_SIMPLE);
                  double distanceToTarget =
                      currentPose.getTranslation().getDistance(targetPose.getTranslation());
                  boolean isFinished =
                      distanceToTarget < V1_DoomSpiralConstants.AUTO_CORRECTION_THRESHOLD_METERS;
                  return !isFinished;
                }),
            V1_SIMPLE_PATH != null
                ? AutoBuilder.followPath(V1_SIMPLE_PATH)
                    .alongWith(
                        V1_DoomSpiralCompositeCommands.stopShooterCommand(shooter, spindexer),
                        intake.collect())
                : Commands.print("V1_DOT path unavailable, skipping"),

            // Stop drive

            Commands.runOnce(() -> drive.stop()),

            // Stop the intake and align the shooter in parallel

            V1_DoomSpiralCompositeCommands.scoreCommand(shooter, intake, spindexer)
                .alongWith(
                    DriveCommands.aimAtHub(drive, V1_DoomSpiralConstants.DRIVE_CONSTANTS),
                    Commands.sequence(Commands.waitSeconds(3.0), intake.agitate()))
                .until(() -> RETURN_TO_MID),
            LEFT_RETURN_PATH != null
                ? AutoBuilder.followPath(LEFT_RETURN_PATH)
                    .alongWith(
                        V1_DoomSpiralCompositeCommands.stopShooterCommand(shooter, spindexer),
                        intake.collect())
                : Commands.print("V1_RETURN path unavailable, skipping"),
            DriveCommands.stop(drive));
    // #else
    // Command routine = Commands.none();
    // #endstudent

    return new BetterAutoChooser.AutoRoutineConfiguration(
        () -> routine.asProxy(),
        () -> AllianceFlipUtil.apply(RIGHT_TRENCH_SIMPLE),
        () ->
            Commands.runOnce(
                () -> {
                  drive.setAutoControllers(
                      V1_DoomSpiralConstants.TRANSLATION_AUTO_GAINS,
                      V1_DoomSpiralConstants.ROTATION_AUTO_GAINS);
                  V1_DoomSpiralRobotState.setAutoTrajectory(
                      AllianceFlipUtil.apply(RIGHT_TRENCH_SIMPLE));
                }));
  }
}
