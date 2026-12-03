package first.robot.commands.v1_DoomSpiral.autonomous;

import first.robot.util.ChoreoAutos;
import choreo.auto.AutoRoutine;
import choreo.auto.AutoTrajectory;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.RobotModeTriggers;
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
import first.robot.util.BetterAutoChooser;

public class V1_DoomSpiralAutoDepotAndBackHub {
  public static final BetterAutoChooser.AutoRoutineConfiguration getAutoRoutine(
      SwerveDrive drive,
      Intake intake,
      V1_DoomSpiralShooter shooter,
      V1_DoomSpiralSpindexer spindexer) {

    // Create the routine and the trajectory

    AutoRoutine routine = ChoreoAutos.factory().newRoutine("DEPOT_AND_BACK_HUB");

    AutoTrajectory DEPOT_AND_BACK_HUB_PATH_1 =
        routine.trajectory(V1_DoomSpiralAutoTrajectoryCache.DEPOT_AND_XXX_PATH_1);
    AutoTrajectory DEPOT_AND_BACK_HUB_PATH_2 =
        routine.trajectory(V1_DoomSpiralAutoTrajectoryCache.DEPOT_AND_BACK_HUB_PATH_2);

    AdjustPathCommand followCommand =
        new AdjustPathCommand(() -> DEPOT_AND_BACK_HUB_PATH_2.getFinalPose().get());

    // #student autos-depot When the routine becomes active: reset odometry, deploy, follow path 1 and correct the end, stop, score while aiming and agitating (9 s max), then deploy and drive path 2.
    routine
        .active()
        .onTrue(
            Commands.sequence(

                // Set the inital pose

                DEPOT_AND_BACK_HUB_PATH_1.resetOdometry(),

                // Deploy the intake

                intake
                    .deploy()
                    .alongWith(intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE)),

                // Follow the path

                DEPOT_AND_BACK_HUB_PATH_1.cmd(),
                followCommand.onlyWhile(
                    () -> {
                      Pose2d currentPose = V1_DoomSpiralRobotState.getGlobalPose();
                      Pose2d targetPose = DEPOT_AND_BACK_HUB_PATH_2.getFinalPose().get();
                      double distanceToTarget =
                          currentPose.getTranslation().getDistance(targetPose.getTranslation());
                      boolean isFinished =
                          distanceToTarget
                              < V1_DoomSpiralConstants.AUTO_CORRECTION_THRESHOLD_METERS;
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
                DEPOT_AND_BACK_HUB_PATH_2.cmd()));
    // #else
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
        () -> routine,
        () -> DEPOT_AND_BACK_HUB_PATH_1.getInitialPose().orElse(new Pose2d()),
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
