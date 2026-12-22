package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.subsystems.shared.elevator.ElevatorConstants;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureEdges;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructurePose;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructurePose.SubsystemPoses;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants.IntakePivotState;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorArmState;
import java.lang.reflect.Method;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Rotation2d;

/** Poses, waiting, and edges: how the superstructure moves from one state to the next. */
class SuperstructureMovesTest extends PootLessonTest {
  @BeforeEach
  void on() {
    enable(RobotMode.TELEOPERATED);
  }

  private static double height(ReefState level) {
    return ElevatorConstants.REEF_STATE_ELEVATOR_POSITION_MAP.get(level).getPosition();
  }

  private static double armGoalFor(ManipulatorArmState state) {
    return state.getAngle(RobotState.getScoreSide()).getDegrees();
  }

  /** Checks that every mechanism was sent to {@code pose}'s goals. */
  private static void sentTo(SuperBench b, V3_PootSuperstructurePose pose, String what) {
    assertNotNull(b.elevatorMotor.goalMeters, what + ": the elevator got no height.");
    assertEquals(height(pose.getElevatorHeight()), b.elevatorMotor.goalMeters, 1e-6, what + ": the elevator should head for " + pose.getElevatorHeight() + ".");
    assertNotNull(b.manipulatorBench.arm.positionGoal, what + ": the arm got no angle.");
    assertEquals(armGoalFor(pose.getArmState()), b.manipulatorBench.arm.positionGoal.getDegrees(), 0.01, what + ": the arm should head for " + pose.getArmState() + ".");
    assertNotNull(b.intakeBench.pivot.positionGoal, what + ": the intake pivot got no angle.");
    assertEquals(pose.getIntakeState().getAngle().getDegrees(), b.intakeBench.pivot.positionGoal.getDegrees(), 0.01, what + ": the intake pivot should head for " + pose.getIntakeState() + ".");
  }

  @Test
  @Tag("reef-ss-pose-command")
  @DisplayName("A pose's command sends all three mechanisms there, at once")
  void poseCommand() {
    try (SuperBench b = new SuperBench().speed(0)) {
      V3_PootSuperstructurePose pose = V3_PootSuperstructureStates.L3_SCORE.getPose();
      Command c = pose.asConfigurationSpaceCommand(b.elevator, b.intakeBench.intake, b.manipulatorBench.manipulator);
      c.initialize();
      c.execute();
      b.mechanisms();
      sentTo(b, pose, "After one loop of the L3_SCORE pose's command");
    }
  }

  private static V3_PootSuperstructurePose testPose(Object flyBy) {
    SubsystemPoses poses = new SubsystemPoses(ReefState.L3, ManipulatorArmState.SCORE, IntakePivotState.HANDOFF);
    if (flyBy instanceof Double d) return new V3_PootSuperstructurePose("TEST", poses, d);
    if (flyBy instanceof Rotation2d r) return new V3_PootSuperstructurePose("TEST", poses, r);
    return new V3_PootSuperstructurePose("TEST", poses);
  }

  /** Sends the mechanisms to {@code pose}, then runs its wait while {@code place} moves them. */
  private static boolean waits(V3_PootSuperstructurePose pose, java.util.function.Consumer<SuperBench> place) {
    try (SuperBench b = new SuperBench().speed(0)) {
      Command go = pose.asConfigurationSpaceCommand(b.elevator, b.intakeBench.intake, b.manipulatorBench.manipulator);
      go.initialize();
      go.execute();
      b.mechanisms();
      return b.runs(pose.wait(b.elevator, b.intakeBench.intake, b.manipulatorBench.manipulator), 10, () -> place.accept(b));
    }
  }

  @Test
  @Tag("poot-pose-wait")
  @DisplayName("Waiting for a pose ends once every mechanism is there, and not before")
  void waitAll() {
    assertFalse(waits(testPose(null), b -> {}), "Nothing has moved yet: the wait shouldn't end.");
    assertFalse(waits(testPose(null), b -> b.elevatorMotor.meters = b.elevatorMotor.goalMeters), "Only the elevator is there. Wait for the arm and the intake too.");
    assertTrue(waits(testPose(null), SuperBench::arrive), "Everything is at its goal: the wait should end.");
  }

  @Test
  @Tag("poot-pose-wait")
  @DisplayName("A fly-by elevator tolerance: close enough on the elevator is enough")
  void flyByElevator() {
    assertTrue(waits(testPose(0.3), b -> b.elevatorMotor.meters = b.elevatorMotor.goalMeters - 0.2), "This pose has a 0.3 m fly-by tolerance. The elevator is 0.2 m away, so move on; don't wait for the arms.");
    assertFalse(waits(testPose(0.3), b -> b.elevatorMotor.meters = b.elevatorMotor.goalMeters - 0.5), "0.5 m away is outside the 0.3 m fly-by tolerance.");
  }

  @Test
  @Tag("poot-pose-wait")
  @DisplayName("A fly-by arm tolerance: close enough on the arm is enough")
  void flyByArm() {
    assertTrue(waits(testPose(Rotation2d.fromDegrees(20)), b -> b.manipulatorBench.arm.position = b.manipulatorBench.arm.positionGoal.minus(Rotation2d.fromDegrees(10))), "This pose has a 20° fly-by arm tolerance. The arm is 10° away, so move on.");
    assertFalse(waits(testPose(Rotation2d.fromDegrees(20)), b -> b.manipulatorBench.arm.position = b.manipulatorBench.arm.positionGoal.minus(Rotation2d.fromDegrees(40))), "40° away is outside the 20° fly-by tolerance.");
  }

  @Test
  @Tag("reef-ss-action")
  @DisplayName("A state's action sets the intake's and the manipulator's roller goals")
  void action() {
    try (SuperBench b = new SuperBench().speed(0)) {
      var action = V3_PootSuperstructureStates.GROUND_INTAKE.getAction();
      action.get(b.intakeBench.intake, b.manipulatorBench.manipulator);
      assertEquals(action.getIntakeRollerState(), b.intakeBench.intake.getRollerGoal(), "GROUND_INTAKE's action should set the intake rollers.");
      assertEquals(action.getManipulatorRollerState(), b.manipulatorBench.manipulator.getRollerGoal(), "GROUND_INTAKE's action should set the manipulator roller.");
    }
  }

  private static Command edge(SuperBench b, V3_PootSuperstructureStates from, V3_PootSuperstructureStates to) {
    try {
      Method m = V3_PootSuperstructureEdges.class.getDeclaredMethod("getEdgeCommand", V3_PootSuperstructureStates.class, V3_PootSuperstructureStates.class, first.robot.subsystems.shared.elevator.Elevator.class, first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntake.class, first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulator.class);
      m.setAccessible(true);
      return (Command) m.invoke(null, from, to, b.elevator, b.intakeBench.intake, b.manipulatorBench.manipulator);
    } catch (ReflectiveOperationException e) {
      throw new RuntimeException(e);
    }
  }

  @Test
  @Tag("reef-ss-edge-command")
  @DisplayName("An edge sends the mechanisms to the next state's pose, and ends when they arrive")
  void edgeCommand() {
    try (SuperBench b = new SuperBench().speed(0)) {
      var to = V3_PootSuperstructureStates.L3_SCORE;
      assertFalse(b.runs(edge(b, V3_PootSuperstructureStates.L3, to), 10, () -> {}), "The mechanisms haven't moved: the edge shouldn't be done yet.");
      sentTo(b, to.getPose(), "The edge L3 -> L3_SCORE");
    }
    try (SuperBench b = new SuperBench().speed(0)) {
      assertTrue(b.runs(edge(b, V3_PootSuperstructureStates.L3, V3_PootSuperstructureStates.L3_SCORE), 10, b::arrive), "Once everything reaches L3_SCORE's pose, the edge should end.");
    }
  }

  @Test
  @Tag("poot-dot-edges")
  @DisplayName("Every edge in the .dot file gets its command")
  void dotEdges() {
    try (SuperBench b = new SuperBench().speed(0)) {
      var graph = b.graph();
      assertTrue(graph.edgeSet().size() > 100, "The .dot file should have loaded (it has 193 edges).");
      for (var e : graph.edgeSet()) {
        var from = graph.getEdgeSource(e);
        var to = graph.getEdgeTarget(e);
        Command c = e.getCommand();
        assertNotNull(c, from + " -> " + to + " has no command.");
        b.elevator.setPosition(0.123);
        b.manipulatorBench.manipulator.setArmGoal(Rotation2d.fromDegrees(7));
        b.mechanisms();
        c.initialize();
        c.execute();
        b.mechanisms();
        c.end(true);
        assertEquals(height(to.getPose().getElevatorHeight()), b.elevatorMotor.goalMeters, 1e-6, "The edge " + from + " -> " + to + " should send the elevator to " + to + "'s height: give each edge the command from its source to its target.");
      }
    }
  }
}
