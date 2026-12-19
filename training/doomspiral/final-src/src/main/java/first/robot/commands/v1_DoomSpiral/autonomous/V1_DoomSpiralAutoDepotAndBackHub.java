package first.robot.commands.v1_DoomSpiral.autonomous;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.path.PathPlannerPath;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.commands.shared.AdjustPathCommand;
import first.robot.commands.shared.DriveCommands;
import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.util.AutoPaths;
import first.robot.util.BetterAutoChooser;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.RobotModeTriggers;
import org.wpilib.math.geometry.Pose2d;

public class V1_DoomSpiralAutoDepotAndBackHub {
  public static final BetterAutoChooser.AutoRoutineConfiguration getAutoRoutine(
      SwerveDrive drive,
      Intake intake,
      V1_DoomSpiralShooter shooter,
      V1_DoomSpiralSpindexer spindexer) {

    // The paths (and poses) this auto uses

    PathPlannerPath DEPOT_AND_BACK_HUB_PATH_1 = AutoPaths.load("DEPOT_AND_XXX_PATH_1");
    PathPlannerPath DEPOT_AND_BACK_HUB_PATH_2 = AutoPaths.load("DEPOT_AND_BACK_HUB_PATH_2");

    AdjustPathCommand followCommand =
        new AdjustPathCommand(() -> AutoPaths.endPose(DEPOT_AND_BACK_HUB_PATH_2));

    // #student autos-depot Build the routine: reset the pose to path 1's start, deploy, follow path 1 and correct the end, stop, score while aiming and agitating (9 s max), then deploy and drive path 2.
    Command routine =
        Commands.sequence(

            // Set the inital pose

            Commands.runOnce(
                () ->
                    V1_DoomSpiralRobotState.resetPose(
                        AutoPaths.startPose(DEPOT_AND_BACK_HUB_PATH_1))),

            // Deploy the intake

            intake
                .deploy()
                .alongWith(intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE)),

            // Follow the path

            AutoBuilder.followPath(DEPOT_AND_BACK_HUB_PATH_1),
            followCommand.onlyWhile(
                () -> {
                  Pose2d currentPose = V1_DoomSpiralRobotState.getGlobalPose();
                  Pose2d targetPose = AutoPaths.endPose(DEPOT_AND_BACK_HUB_PATH_2);
                  double distanceToTarget =
                      currentPose.getTranslation().getDistance(targetPose.getTranslation());
                  boolean isFinished =
                      distanceToTarget < V1_DoomSpiralConstants.AUTO_CORRECTION_THRESHOLD_METERS;
                  return !isFinished;
                }),

            // Stop drive

            Commands.runOnce(() -> drive.stop()),

            // Stop the intake and align the shooter in parallel

            V1_DoomSpiralCompositeCommands.scoreCommand(shooter, intake, spindexer)
                .alongWith(
                    DriveCommands.aimAtHub(drive, V1_DoomSpiralConstants.DRIVE_CONSTANTS),
                    intake.agitate())
                .withTimeout(9.0),
            intake
                .deploy()
                .alongWith(
                    V1_DoomSpiralCompositeCommands.stopShooterCommand(shooter, spindexer),
                    intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE)),
            AutoBuilder.followPath(DEPOT_AND_BACK_HUB_PATH_2));
    // #else
    // Command routine = Commands.none();
    // #endstudent

    RobotModeTriggers.autonomous()
        .negate()
        .onTrue(
            Commands.parallel(
                    V1_DoomSpiralCompositeCommands.stopShooterCommand(shooter, spindexer),
                    intake.stopRollerOverride(),
                    intake.deploy())
                .ignoringDisable(true));

    return new BetterAutoChooser.AutoRoutineConfiguration(
        () -> routine.asProxy(),
        () -> AutoPaths.startPose(DEPOT_AND_BACK_HUB_PATH_1),
        () ->
            Commands.runOnce(
                () -> {
                  drive.setAutoControllers(
                      V1_DoomSpiralConstants.TRANSLATION_AUTO_GAINS,
                      V1_DoomSpiralConstants.ROTATION_AUTO_GAINS);
                  V1_DoomSpiralRobotState.setAutoTrajectory(
                      DEPOT_AND_BACK_HUB_PATH_1, DEPOT_AND_BACK_HUB_PATH_2);
                }));
  }
}
