package first.robot.commands;

import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.commands.CompositeCommands.V1_StackUpCompositeCommands;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.shared.elevator.Elevator.ElevatorCSB;
import first.robot.subsystems.shared.funnel.Funnel.FunnelCSB;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulator;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.AutoPaths;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;

public class AutonomousCommands {

  public static final Command autoALeft(
      Drive drive,
      ElevatorCSB elevator,
      FunnelCSB funnel,
      V1_StackUpManipulator manipulator,
      Camera... cameras) {
    // #student stack-auto The 4-piece left auto as one command sequence: start pose, then score, fetch, score...

    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("A_LEFT_PATH1").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(AutoPaths.load("A_LEFT_PATH1")),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("A_LEFT_PATH2")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("A_LEFT_PATH3")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("A_LEFT_PATH4")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static final Command autoARight(
      Drive drive,
      ElevatorCSB elevator,
      FunnelCSB funnel,
      V1_StackUpManipulator manipulator,
      Camera... cameras) {

    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("A_RIGHT_PATH1").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(AutoPaths.load("A_RIGHT_PATH1")),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("A_RIGHT_PATH2")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("A_RIGHT_PATH3")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("A_RIGHT_PATH4")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.25));
  }

  public static final Command autoBLeft(
      Drive drive,
      ElevatorCSB elevator,
      FunnelCSB funnel,
      V1_StackUpManipulator manipulator,
      Camera... cameras) {

    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("B_LEFT_PATH1").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(AutoPaths.load("B_LEFT_PATH1")),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            elevator.setPosition(() -> ReefState.L4)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("B_LEFT_PATH2")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            elevator.setPosition(() -> ReefState.L4)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW));
  }

  public static final Command autoCLeft(
      Drive drive,
      ElevatorCSB elevator,
      FunnelCSB funnel,
      V1_StackUpManipulator manipulator,
      Camera... cameras) {

    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("C_LEFT_PATH1").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(AutoPaths.load("C_LEFT_PATH1")),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("C_LEFT_PATH2")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("C_LEFT_PATH3")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5),
        V1_StackUpCompositeCommands.twerk(drive, elevator, manipulator, cameras));
  }

  public static final Command autoCRight(
      Drive drive,
      ElevatorCSB elevator,
      FunnelCSB funnel,
      V1_StackUpManipulator manipulator,
      Camera... cameras) {

    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("C_RIGHT_PATH1").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)),
        drive.followPath(AutoPaths.load("C_RIGHT_PATH1")),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("C_RIGHT_PATH2")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("C_RIGHT_PATH3")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT))),
        elevator.setPosition(() -> ReefState.L4),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras), Commands.waitUntil(elevator::atGoal)),
        manipulator.scoreCoral().withTimeout(0.5),
        V1_StackUpCompositeCommands.twerk(drive, elevator, manipulator, cameras));
  }

  public static final Command autoBRight(
      Drive drive,
      ElevatorCSB elevator,
      FunnelCSB funnel,
      V1_StackUpManipulator manipulator,
      Camera... cameras) {

    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("B_RIGHT_PATH1").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(AutoPaths.load("B_RIGHT_PATH1")),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            elevator.setPosition(() -> ReefState.L4)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW),
        Commands.deadline(
            drive.followPath(AutoPaths.load("B_RIGHT_PATH2")),
            V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator),
            Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT))),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            elevator.setPosition(() -> ReefState.L4)),
        manipulator.scoreCoral().withTimeout(0.5),
        elevator.setPosition(() -> ReefState.STOW));
  }

  public static final Command autoDCenter(
      Drive drive, ElevatorCSB elevator, V1_StackUpManipulator manipulator, Camera... cameras) {
    return Commands.sequence(
        Commands.runOnce(
            () ->
                RobotState.resetRobotPose(
                    AllianceFlipUtil.apply(
                        AutoPaths.load("D_CENTER_PATH").getStartingHolonomicPose().get()))),
        Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)),
        drive.followPath(AutoPaths.load("D_CENTER_PATH")),
        Commands.parallel(
            DriveCommands.autoAlignReefCoral(drive, cameras),
            elevator.setPosition(() -> ReefState.L4)),
        manipulator.scoreCoral().withTimeout(0.5),
        V1_StackUpCompositeCommands.twerk(drive, elevator, manipulator, cameras));
  }
}
