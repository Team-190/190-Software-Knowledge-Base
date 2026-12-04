package first.robot.commands;

import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.shared.elevator.Elevator.ElevatorCSB;
import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import first.robot.subsystems.shared.funnel.Funnel.FunnelCSB;
import first.robot.subsystems.shared.funnel.FunnelConstants.FunnelState;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulator;
import first.robot.util.AllianceFlipUtil;
import java.util.Set;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

/**
 * A class that holds composite commands, which are sequences of commands for complex robot actions.
 */
public class CompositeCommands {
  /** A class that holds composite commands that are shared across different robot versions. */
  public static final class SharedCommands {
    /**
     * Creates a command to reset the robot's heading to the alliance-specific zero.
     *
     * @param drive The drive subsystem.
     * @return A command to reset the heading.
     */
    public static final Command resetHeading(Drive drive) {
      return Commands.runOnce(
              () -> {
                RobotState.resetRobotPose(
                    new Pose2d(
                        RobotState.getRobotPoseField().getTranslation(),
                        AllianceFlipUtil.apply(new Rotation2d())));
              })
          .ignoringDisable(true);
    }

    /**
     * Creates a command to set a static reef height in the robot state. This does not move any
     * mechanisms.
     *
     * @param height The reef height to set.
     * @return A command to set the reef height.
     */
    public static final Command setStaticReefHeight(ReefState height) {
      return Commands.runOnce(() -> RobotState.setReefHeight(height));
    }
  }

  /** A class that holds composite commands for the V1_StackUp robot. */
  public static final class V1_StackUpCompositeCommands {
    /**
     * Creates a command to intake coral from the station.
     *
     * @param elevator The elevator subsystem.
     * @param funnel The funnel subsystem.
     * @param manipulator The manipulator subsystem.
     * @return A command to intake coral.
     */
    public static final Command intakeCoral(
        ElevatorCSB elevator, FunnelCSB funnel, V1_StackUpManipulator manipulator) {
      // #student stack-intake-sequence Intake: elevator to CORAL_INTAKE, then run the manipulator and funnel together until the coral is in.
      return Commands.sequence(
              Commands.runOnce(() -> RobotState.setIntakingCoral(true)),
              elevator.setPosition(() -> ReefState.CORAL_INTAKE),
              Commands.waitUntil(elevator::atGoal),
              Commands.race(
                  manipulator.intakeCoral(), funnel.intakeCoral(() -> manipulator.hasCoral())))
          .finallyDo(() -> RobotState.setIntakingCoral(false));
      // #else
      // return Commands.none();
      // #endstudent
    }

    /**
     * Creates a command to intake coral from the station with an override.
     *
     * @param elevator The elevator subsystem.
     * @param funnel The funnel subsystem.
     * @param manipulator The manipulator subsystem.
     * @return A command to intake coral with an override.
     */
    public static final Command intakeCoralOverride(
        ElevatorCSB elevator, FunnelCSB funnel, V1_StackUpManipulator manipulator) {
      return Commands.sequence(
              Commands.runOnce(() -> RobotState.setIntakingCoral(true)),
              elevator.setPosition(() -> ReefState.CORAL_INTAKE),
              Commands.waitUntil(elevator::atGoal),
              Commands.parallel(manipulator.intakeCoral(), funnel.intakeCoral(() -> false)))
          .finallyDo(() -> RobotState.setIntakingCoral(false));
    }

    /**
     * Creates a command to score coral.
     *
     * @param manipulator The manipulator subsystem.
     * @return A command to score coral.
     */
    public static final Command scoreCoral(V1_StackUpManipulator manipulator) {
      return manipulator.scoreCoral().withTimeout(0.4);
    }

    /**
     * Creates a command sequence to score coral, waiting for auto-alignment.
     *
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @param autoAligned A supplier that returns true when the robot is aligned.
     * @return A command sequence to score coral.
     */
    public static final Command scoreCoralSequence(
        ElevatorCSB elevator, V1_StackUpManipulator manipulator, BooleanSupplier autoAligned) {
      // #student stack-score-sequence Score: raise (L4 via L3), wait for alignment, go to height, then spit the coral out (longer for L4).
      return Commands.sequence(
          Commands.either(
              elevator.setPosition(() -> ReefState.L3),
              elevator.setPosition(),
              () ->
                  RobotState.getOIData().currentReefHeight().equals(ReefState.L4)
                      && !elevator.getPosition().equals(ElevatorPositions.L4)),
          Commands.waitUntil(() -> autoAligned.getAsBoolean()),
          elevator.setPosition(),
          Commands.waitSeconds(0.05),
          Commands.waitUntil(elevator::atGoal),
          Commands.either(
              manipulator.scoreL4Coral().withTimeout(0.4),
              manipulator.scoreCoral().withTimeout(0.15),
              () -> RobotState.getOIData().currentReefHeight().equals(ReefState.L4)));
      // #else
      // return Commands.none();
      // #endstudent
    }

    /**
     * Creates a command sequence to automatically score coral.
     *
     * @param drive The drive subsystem.
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @param cameras The vision cameras.
     * @return A command sequence to auto-score coral.
     */
    public static final Command autoScoreCoralSequence(
        Drive drive, ElevatorCSB elevator, V1_StackUpManipulator manipulator, Camera... cameras) {
      return Commands.either(
          autoScoreL1CoralSequence(drive, elevator, manipulator, cameras),
          Commands.sequence(
              Commands.either(
                  elevator.setPosition(() -> ReefState.L2),
                  Commands.none(),
                  () ->
                      RobotState.getOIData().currentReefHeight().equals(ReefState.L1)
                          || RobotState.getOIData().currentReefHeight().equals(ReefState.STOW)
                          || RobotState.getOIData()
                              .currentReefHeight()
                              .equals(ReefState.CORAL_INTAKE)),
              Commands.parallel(
                  DriveCommands.autoAlignReefCoral(drive, cameras),
                  scoreCoralSequence(
                      elevator,
                      manipulator,
                      () -> RobotState.getReefAlignData().atCoralSetpoint())),
              elevator
                  .setPosition(() -> ReefState.STOW)
                  .onlyIf(
                      () ->
                          elevator.getPosition().equals(ElevatorPositions.L3)
                              || elevator.getPosition().equals(ElevatorPositions.L2))),
          () -> RobotState.getOIData().currentReefHeight().equals(ReefState.L1));
    }

    /**
     * Creates a command sequence to automatically score coral at L1.
     *
     * @param drive The drive subsystem.
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @param cameras The vision cameras.
     * @return A command sequence to auto-score coral at L1.
     */
    public static final Command autoScoreL1CoralSequence(
        Drive drive, ElevatorCSB elevator, V1_StackUpManipulator manipulator, Camera... cameras) {
      return Commands.sequence(
          DriveCommands.autoAlignReefCoral(drive, cameras),
          scoreL1Coral(drive, elevator, manipulator));
    }

    /**
     * Creates a command to score coral at L1.
     *
     * @param drive The drive subsystem.
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @return A command to score coral at L1.
     */
    public static final Command scoreL1Coral(
        Drive drive, ElevatorCSB elevator, V1_StackUpManipulator manipulator) {
      return Commands.sequence(
          elevator.setPosition(),
          Commands.waitSeconds(0.02),
          Commands.waitUntil(elevator::atGoal),
          Commands.parallel(
              manipulator.scoreL1Coral().withTimeout(0.8),
              Commands.sequence(
                  Commands.waitSeconds(0.05),
                  Commands.either(
                      DriveCommands.inchMovement(drive, -1, 0.1),
                      DriveCommands.inchMovement(drive, 1, 0.1),
                      () -> RobotState.getOIData().currentReefPost() == ReefPose.LEFT))));
    }

    /**
     * Creates a command for an emergency eject of coral.
     *
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @return A command to eject coral.
     */
    public static final Command emergencyEject(
        ElevatorCSB elevator, V1_StackUpManipulator manipulator) {
      return Commands.sequence(
          elevator.setPosition(() -> ReefState.L1),
          Commands.waitSeconds(0.125),
          Commands.waitUntil(elevator::atGoal),
          manipulator.scoreCoral().withTimeout(0.4),
          elevator.setPosition(() -> ReefState.STOW));
    }

    /**
     * Creates a command to remove algae from the reef. This uses the closest reef tag to
     * automatically pick the reef height.
     *
     * @param drive The drive subsystem.
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @param cameras The vision cameras.
     * @return A command to remove algae.
     */
    public static final Command twerk(
        Drive drive, ElevatorCSB elevator, V1_StackUpManipulator manipulator, Camera... cameras) {
      return Commands.deferredProxy(
          () ->
              twerk(
                  drive,
                  elevator,
                  manipulator,
                  switch (RobotState.getReefAlignData().closestReefTag()) {
                    case 10, 6, 8, 21, 17, 19 -> ReefState.ASS_BOT;
                    case 9, 11, 7, 22, 20, 18 -> ReefState.ASS_TOP;
                    default -> ReefState.ASS_BOT;
                  },
                  cameras));
    }

    /**
     * Creates a command to remove algae from the reef.
     *
     * @param drive The drive subsystem.
     * @param elevator The elevator subsystem.
     * @param manipulator The manipulator subsystem.
     * @param cameras The vision cameras.
     * @return A command to remove algae.
     */
    public static final Command twerk(
        Drive drive,
        ElevatorCSB elevator,
        V1_StackUpManipulator manipulator,
        ReefState level,
        Camera... cameras) {
      return Commands.sequence(
          DriveCommands.autoAlignReefAlgae(drive, cameras),
          elevator.setPosition(() -> ReefState.L4),
          Commands.waitUntil(elevator::atGoal),
          manipulator.toggleAlgaeArm(),
          Commands.waitSeconds(0.1),
          elevator.setPosition(() -> level),
          manipulator.removeAlgae().until(elevator::atGoal),
          manipulator.removeAlgae().withTimeout(0.35),
          manipulator.toggleAlgaeArm());
    }

    /**
     * Creates a command to set the dynamic reef height in the robot state. This sets the height and
     * then moves the elevator to that position.
     *
     * @param height The reef height to set.
     * @param elevator The elevator subsystem.
     * @return A command to set the dynamic reef height.
     */
    public static final Command setDynamicReefHeight(ReefState height, ElevatorCSB elevator) {
      return Commands.sequence(
          Commands.runOnce(() -> RobotState.setReefHeight(height)), elevator.setPosition());
    }

    /**
     * Creates a command to climb the robot.
     *
     * @param elevator The elevator subsystem.
     * @param funnel The funnel subsystem.
     * @param climber The climber subsystem.
     * @param drive The drive subsystem.
     * @return A command to climb.
     */
    public static final Command climb(
        ElevatorCSB elevator, FunnelCSB funnel, Climber climber, Drive drive) {
      return Commands.sequence(
          elevator.setPosition(() -> ReefState.STOW),
          Commands.waitSeconds(0.02),
          Commands.waitUntil(elevator::atGoal),
          funnel.setClapDaddyGoal(FunnelState.CLIMB),
          Commands.parallel(
              climber.releaseClimber(),
              Commands.waitSeconds(
                  ClimberConstants.CLIMBER_TIMING_CONFIG.WAIT_AFTER_RELEASE_SECONDS())),
          Commands.waitUntil(climber::climberReady),
          Commands.deadline(climber.winchClimber(), Commands.run(drive::stop)));
    }
  }
}
