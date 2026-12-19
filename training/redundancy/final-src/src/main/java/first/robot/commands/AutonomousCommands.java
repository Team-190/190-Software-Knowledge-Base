package first.robot.commands;

import com.pathplanner.lib.events.EventTrigger;
import com.pathplanner.lib.path.PathPlannerPath;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.RobotState;
import first.robot.commands.CompositeCommands.V2_RedundancyCompositeCommands;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructure;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntake;
import first.robot.util.AutoPaths;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.kinematics.ChassisVelocities;

public class AutonomousCommands {
  /** What the event markers in the auto paths do. Call once, before any auto runs. */
  public static void bindEvents() {
    new EventTrigger("Funnel").onTrue(Commands.runOnce(() -> RobotState.setAutoClapOverride(true)));
  }

  public static final Command autoALeft(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {

    PathPlannerPath path1 = AutoPaths.load("A_LEFT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("A_LEFT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("A_LEFT_PATH3");
    PathPlannerPath path4 = AutoPaths.load("A_LEFT_PATH4");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path4),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.5));
  }

  public static final Command autoALeftNashoba(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {

    PathPlannerPath path1 = AutoPaths.load("A_LEFT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("A_LEFT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("A_LEFT_PATH_ALT3");
    PathPlannerPath path4 = AutoPaths.load("A_LEFT_PATH_ALT4");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path4),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.5));
  }

  public static final Command autoALeftDAVE(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {

    PathPlannerPath path1 = AutoPaths.load("A_LEFT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("A_LEFT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("A_LEFT_PATH3");
    PathPlannerPath path4 = AutoPaths.load("A_LEFT_PATH4_ALT_ALT");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.25),
        Commands.deadline(
            drive.followPath(path4),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(
            V2_RedundancySuperstructureStates.STOW_DOWN,
            V2_RedundancySuperstructureStates.SCORE_L4,
            0.5));
  }

  public static final Command autoARight(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {

    PathPlannerPath path1 = AutoPaths.load("A_RIGHT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("A_RIGHT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("A_RIGHT_PATH3");
    PathPlannerPath path4 = AutoPaths.load("A_RIGHT_PATH4");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.25),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.25),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.25),
        Commands.deadline(
            drive.followPath(path4),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5));
  }

  public static final Command autoBLeft(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("B_LEFT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("B_LEFT_PATH2");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            superstructure.runGoal(V2_RedundancySuperstructureStates.L4)),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            superstructure.runGoal(V2_RedundancySuperstructureStates.L4)),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        superstructure.runGoal(V2_RedundancySuperstructureStates.STOW_DOWN));
  }

  public static final Command autoCLeft(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("C_LEFT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("C_LEFT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("C_LEFT_PATH3");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5));
  }

  public static final Command autoCLeftPush(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("C_LEFT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("C_LEFT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("C_LEFT_PATH3");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runEnd(
                () -> drive.runVelocity(new ChassisVelocities(0.0, -1.0, 0.0)), () -> drive.stop())
            .withTimeout(0.5),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5));
  }

  public static final Command autoCRight(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("C_RIGHT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("C_RIGHT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("C_RIGHT_PATH3");
    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5));
  }

  public static final Command autoCRightPush(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("C_RIGHT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("C_RIGHT_PATH2");
    PathPlannerPath path3 = AutoPaths.load("C_RIGHT_PATH3");
    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        Commands.runEnd(
                () -> drive.runVelocity(new ChassisVelocities(0.0, 1.0, 0.0)), () -> drive.stop())
            .withTimeout(0.5),
        drive.followPath(path1),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path3),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.runOnce(() -> RobotState.setAutoClapOverride(false)),
        superstructure.runGoal(V2_RedundancySuperstructureStates.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            Commands.waitUntil(() -> superstructure.atGoal())),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5));
  }

  public static final Command autoBRight(
      Drive drive,
      V2_RedundancyIntake intake,
      V2_RedundancySuperstructure superstructure,
      Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("B_RIGHT_PATH1");
    PathPlannerPath path2 = AutoPaths.load("B_RIGHT_PATH2");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(path1),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            superstructure.runGoal(V2_RedundancySuperstructureStates.L4)),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        Commands.deadline(
            drive.followPath(path2),
            V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            superstructure.runGoal(V2_RedundancySuperstructureStates.L4)),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5),
        superstructure.runGoal(V2_RedundancySuperstructureStates.STOW_DOWN));
  }

  public static final Command autoDCenter(
      Drive drive, V2_RedundancySuperstructure superstructure, Camera... cameras) {
    PathPlannerPath path1 = AutoPaths.load("D_CENTER_PATH");

    return Commands.sequence(
        drive.resetPoseTo(path1),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(path1),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            superstructure.runGoal(V2_RedundancySuperstructureStates.L4)),
        superstructure.runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_L4, 0.5));
  }
}
