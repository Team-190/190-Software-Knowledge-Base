package first.robot.lessons;

import static first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.RobotState;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorRollerState;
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

/** Which edges are allowed, finding a way to the goal, and following it. */
class SuperstructureGraphTest extends PootLessonTest {
  @BeforeEach
  void on() {
    enable(RobotMode.TELEOPERATED);
    RobotState.setHasAlgae(false);
  }

  @Test
  @Tag("reef-ss-edge-allowed")
  @DisplayName("NO_ALGAE edges are closed while holding algae")
  void algaeRule() {
    try (SuperBench b = new SuperBench()) {
      assertTrue(b.allowed(L2_ALGAE, STOW_DOWN, STOW_DOWN), "With no algae, a NO_ALGAE edge is open.");
      RobotState.setHasAlgae(true);
      assertFalse(b.allowed(L2_ALGAE, STOW_DOWN, STOW_DOWN), "Holding algae, L2_ALGAE -> STOW_DOWN (a NO_ALGAE edge) is closed.");
      assertTrue(b.allowed(L2_ALGAE, STOW_UP, STOW_UP), "Holding algae, an UNCONSTRAINED edge is still open.");
    }
  }

  @Test
  @Tag("reef-ss-edge-allowed")
  @DisplayName("Without algae, the way into STOW_UP is through INVERSE_FLIP_UP")
  void pathRule() {
    try (SuperBench b = new SuperBench()) {
      assertFalse(b.allowed(L3, STOW_UP, STOW_UP), "Going to STOW_UP with no algae, L3 -> STOW_UP is closed: only INVERSE_FLIP_UP -> STOW_UP is allowed.");
      assertTrue(b.allowed(INVERSE_FLIP_UP, STOW_UP, STOW_UP), "INVERSE_FLIP_UP -> STOW_UP is the way in.");
      assertTrue(b.allowed(L3, STOW_UP, L4), "The rule is only for when STOW_UP is the goal.");
      RobotState.setHasAlgae(true);
      assertTrue(b.allowed(L3, STOW_UP, STOW_UP), "Holding algae, the rule doesn't apply.");
    }
  }

  /** Steps from {@code start} to {@code goal} over allowed edges, by our own search; -1 if there's no way. */
  private static int distance(SuperBench b, V3_PootSuperstructureStates start, V3_PootSuperstructureStates goal) {
    var graph = b.graph();
    Map<V3_PootSuperstructureStates, Integer> d = new HashMap<>();
    ArrayDeque<V3_PootSuperstructureStates> q = new ArrayDeque<>();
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

  private static void firstStepOk(SuperBench b, V3_PootSuperstructureStates start, V3_PootSuperstructureStates goal) {
    Optional<V3_PootSuperstructureStates> next = b.bfs(start, goal);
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
    try (SuperBench b = new SuperBench()) {
      firstStepOk(b, START, L4_SCORE);
      firstStepOk(b, STOW_DOWN, L4);
      firstStepOk(b, L2_SCORE, GROUND_INTAKE);
      firstStepOk(b, STOW_DOWN, STOW_UP);
      RobotState.setHasAlgae(true);
      firstStepOk(b, L2_ALGAE, BARGE);
    }
  }

  @Test
  @Tag("reef-ss-bfs")
  @DisplayName("With no way there, the search finds nothing")
  void noWay() {
    try (SuperBench b = new SuperBench()) {
      assertEquals(-1, distance(b, STOW_DOWN, OVERRIDE), "(No edge leads to OVERRIDE.)");
      assertTrue(b.bfs(STOW_DOWN, OVERRIDE).isEmpty(), "Nothing leads to OVERRIDE, so there's no next state.");
    }
  }

  @Test
  @Tag("reef-ss-run-goal")
  @DisplayName("runGoal sets the superstructure's goal, as a command that needs the superstructure")
  void runGoal() {
    try (SuperBench b = new SuperBench()) {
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
    try (SuperBench b = new SuperBench().speed(0.05)) {
      b.goal(L3_SCORE);
      assertTrue(b.until(L3_SCORE, 400), "It should reach L3_SCORE; it's at " + b.superstructure.getCurrentState() + " (visited " + b.visited + ").");
      for (int i = 1; i < b.visited.size(); i++)
        assertNotNull(b.graph().getEdge(b.visited.get(i - 1), b.visited.get(i)), "It jumped from " + b.visited.get(i - 1) + " to " + b.visited.get(i) + ", which isn't an edge.");
      assertEquals(START, b.visited.get(0), "It starts at START.");
      b.loops(10);
      assertEquals(L3_SCORE, b.superstructure.getCurrentState(), "At the goal, it stays.");
      assertNull(b.superstructure.getNextState(), "At the goal, there's no next state.");
    }
  }

  @Test
  @Tag("reef-ss-step")
  @DisplayName("It doesn't arrive at the next state before the edge is done")
  void waitsForEdge() {
    try (SuperBench b = new SuperBench().speed(0.005)) {
      b.goal(L4);
      for (int i = 0; i < 400 && b.superstructure.getNextState() != L4; i++) b.loop();
      assertEquals(L4, b.superstructure.getNextState(), "It should start the edge to L4 (visited " + b.visited + ").");
      b.loops(5);
      assertNotEquals(L4, b.superstructure.getCurrentState(), "The elevator is still on its way: it isn't at L4 yet.");
    }
  }

  @Test
  @Tag("reef-ss-step")
  @DisplayName("Disabled, the superstructure has no next state")
  void disabled() {
    try (SuperBench b = new SuperBench().speed(0.005)) {
      b.goal(L4);
      for (int i = 0; i < 400 && b.superstructure.getNextState() != L4; i++) b.loop();
      RobotState.setMode(RobotState.RobotMode.DISABLED);
      b.loop();
      assertNull(b.superstructure.getNextState(), "When the robot is disabled, forget the next state.");
    }
  }

  @Test
  @Tag("reef-ss-run-action")
  @DisplayName("A state's rollers run once the mechanisms reach its pose, not before")
  void actionOnArrival() {
    try (SuperBench b = new SuperBench().speed(0.01)) {
      b.goal(L3_SCORE);
      for (int i = 0; i < 600 && b.superstructure.getNextState() != L3_SCORE; i++) b.loop();
      assertEquals(L3_SCORE, b.superstructure.getNextState(), "It should start the edge to L3_SCORE (visited " + b.visited + ").");
      b.loop();
      assertNotEquals(ManipulatorRollerState.SCORE_CORAL, b.manipulatorBench.manipulator.getRollerGoal(), "The arm is still swinging to L3_SCORE: don't score yet.");
      assertTrue(b.until(L3_SCORE, 400), "It should reach L3_SCORE.");
      b.loops(3);
      assertEquals(ManipulatorRollerState.SCORE_CORAL, b.manipulatorBench.manipulator.getRollerGoal(), "At L3_SCORE, run its action: the manipulator scores.");
    }
  }

  @Test
  @Tag("reef-ss-set-goal")
  @DisplayName("Going up to L4, a new goal of STOW_DOWN turns it around at once")
  void turnsAround() {
    try (SuperBench b = new SuperBench().speed(0.01)) {
      b.goal(STOW_DOWN);
      assertTrue(b.until(STOW_DOWN, 400), "(It should get to STOW_DOWN first.)");
      b.goal(L4);
      for (int i = 0; i < 100 && b.superstructure.getNextState() != L4; i++) b.loop();
      b.loops(10);
      double partWay = b.elevatorMotor.meters;
      assertTrue(partWay > 0.05, "(The elevator should be on its way up.)");
      b.goal(STOW_DOWN);
      b.loops(3);
      assertTrue(b.elevatorMotor.meters < partWay, "Asked to stow on the way up, the elevator should head back down now, not finish going up first (it went from " + partWay + " to " + b.elevatorMotor.meters + " m).");
      assertTrue(b.until(STOW_DOWN, 400), "And it should get back to STOW_DOWN.");
    }
  }

  @Test
  @Tag("reef-ss-set-goal")
  @DisplayName("Asking for the same goal again changes nothing")
  void sameGoal() {
    try (SuperBench b = new SuperBench().speed(0.01)) {
      b.goal(STOW_DOWN);
      assertTrue(b.until(STOW_DOWN, 400), "(It should get to STOW_DOWN first.)");
      b.goal(L4);
      for (int i = 0; i < 100 && b.superstructure.getNextState() != L4; i++) b.loop();
      b.loops(5);
      double h = b.elevatorMotor.meters;
      b.goal(L4);
      b.loops(5);
      assertEquals(L4, b.superstructure.getNextState(), "Still going to L4.");
      assertTrue(b.elevatorMotor.meters > h, "Still going up.");
    }
  }
}
