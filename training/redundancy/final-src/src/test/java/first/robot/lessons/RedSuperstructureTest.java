package first.robot.lessons;

import static first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.RobotState;
import first.robot.subsystems.shared.elevator.ElevatorConstants;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureEdges;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructurePose;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants.ManipulatorRollerState;
import java.lang.reflect.Method;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.RobotMode;

/** Redundancy's superstructure: poses, actions, edges, the search, and stepping through the graph. */
class RedSuperstructureTest extends RedundancyLessonTest {
  @BeforeEach
  void on() {
    enable(RobotMode.TELEOPERATED);
    RobotState.setHasAlgae(false);
  }

  private static double height(ReefState level) {
    return ElevatorConstants.REEF_STATE_ELEVATOR_POSITION_MAP.get(level).getPosition();
  }

  /** Checks that every mechanism was sent to {@code pose}'s goals. */
  private static void sentTo(RedSuperBench b, V2_RedundancySuperstructurePose pose, String what) {
    assertNotNull(b.elevatorMotor.goalMeters, what + ": the elevator got no height.");
    assertEquals(height(pose.getElevatorHeight()), b.elevatorMotor.goalMeters, 1e-6, what + ": the elevator should head for " + pose.getElevatorHeight() + ".");
    assertNotNull(b.parts.arm.positionGoal, what + ": the arm got no angle.");
    assertEquals(pose.getArmState().getAngle().getDegrees(), b.parts.arm.positionGoal.getDegrees(), 0.01, what + ": the arm should head for " + pose.getArmState() + ".");
    assertNotNull(b.parts.slide.goalMeters, what + ": the intake slide got no goal.");
    assertEquals(pose.getIntakeState().getDistance(), b.parts.slide.goalMeters, 1e-6, what + ": the intake slide should head for " + pose.getIntakeState() + ".");
    assertEquals(pose.getFunnelState(), b.funnelBench.funnel.getClapDaddyGoal(), what + ": the funnel should head for " + pose.getFunnelState() + ".");
  }

  private static void poseOnce(V2_RedundancySuperstructureStates state) {
    try (RedSuperBench b = new RedSuperBench().speed(0)) {
      V2_RedundancySuperstructurePose pose = state.getPose();
      Command c = pose.asCommand(b.elevator, b.funnelBench.funnel, b.parts.intake, b.parts.manipulator);
      c.initialize();
      c.execute();
      b.mechanisms();
      sentTo(b, pose, "After one loop of the " + state + " pose's command");
    }
  }

  @Test
  @Tag("reef-ss-pose-command")
  @DisplayName("A pose's command sends all four mechanisms there, at once")
  void poseCommand() {
    poseOnce(SCORE_L1);
    poseOnce(FUNNEL_CLOSE_WITH_STOW_UP);
  }

  @Test
  @Tag("reef-ss-action")
  @DisplayName("A state's action sets the funnel's, intake's and manipulator's rollers")
  void action() {
    try (RedSuperBench b = new RedSuperBench().speed(0)) {
      var station = INTAKE_STATION.getAction();
      station.get(b.funnelBench.funnel, b.parts.intake, b.parts.manipulator);
      assertEquals(station.getFunnelRollerState(), b.funnelBench.funnel.getRollerGoal(), "INTAKE_STATION's action should run the funnel roller.");
      assertEquals(station.getManipulatorRollerState().getVoltage(), b.parts.roller.volts, 1e-6, "INTAKE_STATION's action should run the manipulator roller.");
      var floor = INTAKE_FLOOR.getAction();
      floor.get(b.funnelBench.funnel, b.parts.intake, b.parts.manipulator);
      assertEquals(floor.getIntakeRollerState(), b.parts.intake.getIntakeRollerGoal(), "INTAKE_FLOOR's action should run the intake roller.");
      assertEquals(floor.getFunnelRollerState(), b.funnelBench.funnel.getRollerGoal(), "INTAKE_FLOOR's action stops the funnel roller.");
    }
  }

  private static Command edge(RedSuperBench b, V2_RedundancySuperstructureStates from, V2_RedundancySuperstructureStates to) {
    try {
      Method m = V2_RedundancySuperstructureEdges.class.getDeclaredMethod("getEdgeCommand", V2_RedundancySuperstructureStates.class, V2_RedundancySuperstructureStates.class, first.robot.subsystems.shared.elevator.Elevator.class, first.robot.subsystems.shared.funnel.Funnel.class, first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntake.class, first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulator.class);
      m.setAccessible(true);
      return (Command) m.invoke(null, from, to, b.elevator, b.funnelBench.funnel, b.parts.intake, b.parts.manipulator);
    } catch (ReflectiveOperationException e) {
      throw new RuntimeException(e);
    }
  }

  @Test
  @Tag("reef-ss-edge-command")
  @DisplayName("An ordinary edge sends the mechanisms to the next state's pose")
  void edgeCommand() {
    try (RedSuperBench b = new RedSuperBench().speed(0)) {
      b.runs(edge(b, L1, L2), 3, () -> {});
      b.mechanisms();
      sentTo(b, L2.getPose(), "The edge L1 -> L2");
    }
    try (RedSuperBench b = new RedSuperBench().speed(0)) {
      b.runs(edge(b, FUNNEL_CLOSE_WITH_STOW_DOWN, STOW_DOWN), 3, () -> {});
      b.mechanisms();
      sentTo(b, STOW_DOWN.getPose(), "The edge FUNNEL_CLOSE_WITH_STOW_DOWN -> STOW_DOWN");
    }
  }

  @Test
  @Tag("reef-ss-edge-allowed")
  @DisplayName("ALGAE edges need algae, NO_ALGAE edges need none, the rest are always open")
  void algaeRule() {
    try (RedSuperBench b = new RedSuperBench()) {
      assertTrue(b.allowed(STOW_DOWN, L1, L1), "With no algae, a NO_ALGAE edge (STOW_DOWN -> L1) is open.");
      assertFalse(b.allowed(STOW_UP, BARGE, BARGE), "With no algae, an ALGAE edge (STOW_UP -> BARGE) is closed.");
      assertTrue(b.allowed(L1, L2, L2), "A NONE edge (L1 -> L2) is always open.");
      RobotState.setHasAlgae(true);
      assertFalse(b.allowed(STOW_DOWN, L1, L1), "Holding algae, a NO_ALGAE edge (STOW_DOWN -> L1) is closed.");
      assertTrue(b.allowed(STOW_UP, BARGE, BARGE), "Holding algae, an ALGAE edge (STOW_UP -> BARGE) is open.");
      assertTrue(b.allowed(L1, L2, L2), "A NONE edge (L1 -> L2) is open with algae too.");
    }
  }

  /** Steps from {@code start} to {@code goal} over allowed edges, by our own search; -1 if there's no way. */
  private static int distance(RedSuperBench b, V2_RedundancySuperstructureStates start, V2_RedundancySuperstructureStates goal) {
    var graph = b.graph();
    Map<V2_RedundancySuperstructureStates, Integer> d = new HashMap<>();
    ArrayDeque<V2_RedundancySuperstructureStates> q = new ArrayDeque<>();
    d.put(start, 0);
    q.add(start);
    while (!q.isEmpty()) {
      var s = q.poll();
      if (s == goal) return d.get(s);
      for (var e : graph.outgoingEdgesOf(s)) {
        var t = graph.getEdgeTarget(e);
        if (!d.containsKey(t) && b.allowed(s, t, goal)) {
          d.put(t, d.get(s) + 1);
          q.add(t);
        }
      }
    }
    return -1;
  }

  private static void firstStepOk(RedSuperBench b, V2_RedundancySuperstructureStates start, V2_RedundancySuperstructureStates goal) {
    Optional<V2_RedundancySuperstructureStates> next = b.bfs(start, goal);
    int whole = distance(b, start, goal);
    assertTrue(next.isPresent(), "There's a way from " + start + " to " + goal + " (" + whole + " steps); bfs found none.");
    var n = next.get();
    assertNotNull(b.graph().getEdge(start, n), "bfs(" + start + ", " + goal + ") said " + n + ", but there's no edge " + start + " -> " + n + ". Return the FIRST state to move to.");
    assertTrue(b.allowed(start, n, goal), start + " -> " + n + " isn't allowed right now.");
    assertEquals(whole - 1, distance(b, n, goal), "From " + start + ", going to " + n + " isn't on a shortest way to " + goal + " (" + whole + " steps).");
  }

  @Test
  @Tag("reef-ss-bfs")
  @DisplayName("The search picks the first step of a shortest way to the goal")
  void bfs() {
    try (RedSuperBench b = new RedSuperBench()) {
      firstStepOk(b, START, SCORE_L4);
      firstStepOk(b, STOW_DOWN, INTAKE_FLOOR);
      firstStepOk(b, SCORE_L2, INTAKE_REEF_L3);
      RobotState.setHasAlgae(true);
      firstStepOk(b, INTAKE_REEF_L2, SCORE_BARGE);
      firstStepOk(b, REEF_ACQUISITION_L3, SCORE_PROCESSOR);
    }
  }

  @Test
  @Tag("reef-ss-bfs")
  @DisplayName("With no way there, the search finds nothing")
  void noWay() {
    try (RedSuperBench b = new RedSuperBench()) {
      assertEquals(-1, distance(b, STOW_DOWN, OVERRIDE), "(No edge leads to OVERRIDE.)");
      assertTrue(b.bfs(STOW_DOWN, OVERRIDE).isEmpty(), "Nothing leads to OVERRIDE, so there's no next state.");
    }
  }

  @Test
  @Tag("reef-ss-run-goal")
  @DisplayName("runGoal sets the superstructure's goal, as a command that needs the superstructure")
  void runGoal() {
    try (RedSuperBench b = new RedSuperBench()) {
      Command c = b.superstructure.runGoal(L3);
      assertTrue(c.getRequirements().contains(b.superstructure), "The command should require the superstructure, so two goals can't fight.");
      c.initialize();
      c.execute();
      c.end(false);
      assertEquals(L3, b.superstructure.getTargetState(), "After it runs, the superstructure's goal is L3.");
    }
  }

  @Test
  @Tag("reef-ss-step")
  @DisplayName("Given a goal, the superstructure walks the graph, one edge at a time, and stops there")
  void walks() {
    try (RedSuperBench b = new RedSuperBench().speed(0.05)) {
      b.goal(SCORE_L3);
      assertTrue(b.until(SCORE_L3, 400), "It should reach SCORE_L3; it's at " + b.superstructure.getCurrentState() + " (visited " + b.visited + ").");
      for (int i = 1; i < b.visited.size(); i++)
        assertNotNull(b.graph().getEdge(b.visited.get(i - 1), b.visited.get(i)), "It jumped from " + b.visited.get(i - 1) + " to " + b.visited.get(i) + ", which isn't an edge.");
      assertEquals(START, b.visited.get(0), "It starts at START.");
      b.loops(10);
      assertEquals(SCORE_L3, b.superstructure.getCurrentState(), "At the goal, it stays.");
      assertNull(b.superstructure.getNextState(), "At the goal, there's no next state.");
    }
  }

  /** Gets to STOW_DOWN and lets every mechanism settle there. */
  private static void settleAtStow(RedSuperBench b) {
    b.goal(STOW_DOWN);
    assertTrue(b.until(STOW_DOWN, 400), "(It should get to STOW_DOWN first.)");
    b.arrive();
    b.loops(3);
  }

  @Test
  @Tag("reef-ss-step")
  @DisplayName("It doesn't arrive at the next state before the edge is done")
  void waitsForEdge() {
    try (RedSuperBench b = new RedSuperBench().speed(0.005)) {
      settleAtStow(b);
      b.goal(FLOOR_ACQUISITION);
      for (int i = 0; i < 50 && b.superstructure.getNextState() != FLOOR_ACQUISITION; i++) b.loop();
      assertEquals(FLOOR_ACQUISITION, b.superstructure.getNextState(), "It should start the edge to FLOOR_ACQUISITION (visited " + b.visited + ").");
      b.loops(5);
      assertNotEquals(FLOOR_ACQUISITION, b.superstructure.getCurrentState(), "The intake slide is still on its way: it isn't at FLOOR_ACQUISITION yet.");
    }
  }

  @Test
  @Tag("reef-ss-step")
  @DisplayName("Disabled, the superstructure has no next state")
  void disabled() {
    try (RedSuperBench b = new RedSuperBench().speed(0.005)) {
      settleAtStow(b);
      b.goal(FLOOR_ACQUISITION);
      for (int i = 0; i < 50 && b.superstructure.getNextState() != FLOOR_ACQUISITION; i++) b.loop();
      RobotState.setMode(RobotState.RobotMode.DISABLED);
      b.loop();
      assertNull(b.superstructure.getNextState(), "When the robot is disabled, forget the next state.");
      RobotState.setMode(RobotState.RobotMode.TELEOP);
    }
  }

  @Test
  @Tag("reef-ss-run-action")
  @DisplayName("A state's rollers run once the mechanisms reach its pose, not before")
  void actionOnArrival() {
    try (RedSuperBench b = new RedSuperBench().speed(0.01)) {
      settleAtStow(b);
      b.goal(SCORE_L3);
      for (int i = 0; i < 600 && b.superstructure.getNextState() != SCORE_L3; i++) b.loop();
      assertEquals(SCORE_L3, b.superstructure.getNextState(), "It should start the edge to SCORE_L3 (visited " + b.visited + ").");
      b.loop();
      assertNotEquals(ManipulatorRollerState.SCORE_CORAL, b.parts.manipulator.getRollerGoal(), "The elevator is still rising to L3: don't score yet.");
      assertTrue(b.until(SCORE_L3, 400), "It should reach SCORE_L3.");
      b.loops(3);
      assertEquals(ManipulatorRollerState.SCORE_CORAL, b.parts.manipulator.getRollerGoal(), "At SCORE_L3, run its action: the manipulator scores.");
      assertEquals(ManipulatorRollerState.SCORE_CORAL.getVoltage(), b.parts.roller.volts, 1e-6, "And the roller gets the scoring voltage.");
    }
  }

  @Test
  @Tag("reef-ss-set-goal")
  @DisplayName("Going out to FLOOR_ACQUISITION, a new goal of STOW_DOWN turns it around at once")
  void turnsAround() {
    try (RedSuperBench b = new RedSuperBench().speed(0.01)) {
      settleAtStow(b);
      b.goal(FLOOR_ACQUISITION);
      for (int i = 0; i < 50 && b.superstructure.getNextState() != FLOOR_ACQUISITION; i++) b.loop();
      b.loops(10);
      double partWay = b.parts.slide.meters;
      assertTrue(partWay > 0.05, "(The intake slide should be on its way out.)");
      b.goal(STOW_DOWN);
      b.loops(10);
      assertTrue(b.parts.slide.meters < partWay, "Asked to stow on the way out, the slide should head back in now, not finish going out first (it went from " + partWay + " to " + b.parts.slide.meters + " m).");
      assertTrue(b.until(STOW_DOWN, 400), "And it should get back to STOW_DOWN.");
    }
  }

  @Test
  @Tag("reef-ss-set-goal")
  @DisplayName("Asking for the same goal again changes nothing")
  void sameGoal() {
    try (RedSuperBench b = new RedSuperBench().speed(0.01)) {
      settleAtStow(b);
      b.goal(FLOOR_ACQUISITION);
      for (int i = 0; i < 50 && b.superstructure.getNextState() != FLOOR_ACQUISITION; i++) b.loop();
      b.loops(5);
      double m = b.parts.slide.meters;
      b.goal(FLOOR_ACQUISITION);
      b.loops(5);
      assertEquals(FLOOR_ACQUISITION, b.superstructure.getNextState(), "Still going to FLOOR_ACQUISITION.");
      assertTrue(b.parts.slide.meters > m, "Still going out.");
    }
  }
}
