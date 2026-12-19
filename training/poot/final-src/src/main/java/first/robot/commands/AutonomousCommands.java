package first.robot.commands;

import com.pathplanner.lib.path.PathPlannerPath;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructure;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntake;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulator;
import first.robot.util.AutoPaths;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;

public class AutonomousCommands {

  public static final Command autoERight(
      Drive drive,
      V3_PootSuperstructure superstructure,
      V3_PootIntake intake,
      V3_PootManipulator manipulator,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("E_RIGHT_PATH_1");
    PathPlannerPath path2 = AutoPaths.load("E_RIGHT_PATH_2");
    PathPlannerPath path3 = AutoPaths.load("E_RIGHT_PATH_3");
    PathPlannerPath path4 = AutoPaths.load("E_RIGHT_PATH_4");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        Commands.parallel(
            drive.followPath(path1), superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP)),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
            drive.followPath(path2),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.5)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L4))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
            drive.followPath(path3),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.5)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L4))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
            drive.followPath(path4),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.5)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L4))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE));
  }

  public static final Command autoELeft(
      Drive drive,
      V3_PootSuperstructure superstructure,
      V3_PootIntake intake,
      V3_PootManipulator manipulator,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("E_RIGHT_PATH_1").mirrorPath();
    PathPlannerPath path2 = AutoPaths.load("E_RIGHT_PATH_2").mirrorPath();
    PathPlannerPath path3 = AutoPaths.load("E_RIGHT_PATH_3").mirrorPath();
    PathPlannerPath path4 = AutoPaths.load("E_RIGHT_PATH_4").mirrorPath();

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
            drive.followPath(path2),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((2.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
            drive.followPath(path3),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.5)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
            drive.followPath(path4),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.5)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE));
  }

  public static final Command autoERightBack(
      Drive drive,
      V3_PootSuperstructure superstructure,
      V3_PootIntake intake,
      V3_PootManipulator manipulator,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("E_RIGHT_PATH_1_BACK");
    PathPlannerPath path2 = AutoPaths.load("E_RIGHT_PATH_2_BACK");
    PathPlannerPath path3 = AutoPaths.load("E_RIGHT_PATH_3_BACK");
    PathPlannerPath path4 = AutoPaths.load("E_RIGHT_PATH_4_BACK");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(path1),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            drive.followPath(path2),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L2))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L2, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L2_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
            drive.followPath(path3),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L2))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L2, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L2_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            drive.followPath(path4),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L4))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE));
  }

  public static final Command autoELeftBack(
      Drive drive,
      V3_PootSuperstructure superstructure,
      V3_PootIntake intake,
      V3_PootManipulator manipulator,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("E_RIGHT_PATH_1_BACK").mirrorPath();
    PathPlannerPath path2 = AutoPaths.load("E_RIGHT_PATH_2_BACK").mirrorPath();
    PathPlannerPath path3 = AutoPaths.load("E_RIGHT_PATH_3_BACK").mirrorPath();
    PathPlannerPath path4 = AutoPaths.load("E_RIGHT_PATH_4_BACK").mirrorPath();

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            drive.followPath(path2),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L2))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L2, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L2_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
            drive.followPath(path3),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L2))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L2, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L2_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            drive.followPath(path4),
            superstructure
                .runGoal(V3_PootSuperstructureStates.GROUND_INTAKE_CORAL)
                .andThen(Commands.waitSeconds((1.0)))
                .andThen(superstructure.runGoal(V3_PootSuperstructureStates.L4))),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE));
  }

  public static final Command autoFLeft(
      Drive drive,
      V3_PootSuperstructure superstructure,
      V3_PootIntake intake,
      V3_PootManipulator manipulator,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("F_PATH_1");
    PathPlannerPath path2 = AutoPaths.load("F_PATH_2");
    PathPlannerPath path3 = AutoPaths.load("F_PATH_3");
    PathPlannerPath path4 = AutoPaths.load("F_PATH_4");
    PathPlannerPath path5 = AutoPaths.load("F_PATH_5");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.parallel(
            drive.followPath(path2),
            superstructure.runGoal(V3_PootSuperstructureStates.L3_ALGAE_INTAKE)),
        Commands.parallel(
            drive.followPath(path3), superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP)),
        Commands.runOnce(() -> drive.stop()),
        CompositeCommands.V3_PootCompositeCommands.optimalScoreBarge(superstructure),
        Commands.parallel(
            drive.followPath(path4),
            superstructure.runGoal(V3_PootSuperstructureStates.L2_ALGAE_INTAKE)),
        Commands.parallel(
            drive.followPath(path5), superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP)),
        Commands.runOnce(() -> drive.stop()),
        CompositeCommands.V3_PootCompositeCommands.optimalScoreBarge(superstructure));
  }

  public static final Command autoFLeftMinimal(
      Drive drive,
      V3_PootSuperstructure superstructure,
      V3_PootIntake intake,
      V3_PootManipulator manipulator,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("F_PATH_1");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        CompositeCommands.V3_PootCompositeCommands.optimalAutoScoreCoralSequence(
            drive, superstructure, ReefState.L4, cameras),
        superstructure.runGoal(V3_PootSuperstructureStates.L4_SCORE),
        superstructure.waitUntilAtGoal(),
        Commands.runOnce(() -> drive.stop()));
  }
}
