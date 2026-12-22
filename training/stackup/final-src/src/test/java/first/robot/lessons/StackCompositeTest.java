package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.commands.CompositeCommands.V1_StackUpCompositeCommands;
import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulatorConstants;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.hardware.hal.RobotMode;

/** StackUp's intake and score sequences. */
class StackCompositeTest extends StackUpLessonTest {
  @BeforeEach
  void on() {
    enable(RobotMode.TELEOPERATED);
  }

  @AfterEach
  void putBack() {
    RobotState.setReefHeight(ReefState.STOW);
  }

  @Test
  @Tag("stack-intake-sequence")
  @DisplayName("Intake: drop to CORAL_INTAKE, then run the funnel and the roller until coral is in")
  void intake() {
    try (StackBench b = new StackBench()) {
      b.elevatorMotor.metersPerLoop = 0.02;
      b.elevatorMotor.meters = 0.5;
      b.loop();
      Command c = V1_StackUpCompositeCommands.intakeCoral(b.elevator, b.funnel, b.manipulator);
      CommandScheduler.getInstance().schedule(c);
      b.loops(2);
      assertTrue(RobotState.isIntakingCoral(), "While intaking, tell RobotState.");
      assertEquals(ElevatorPositions.CORAL_INTAKE.getPosition(), b.elevatorMotor.goalMeters, 1e-6, "First, the elevator goes to CORAL_INTAKE.");
      assertEquals(0, b.roller.volts, 1e-6, "The elevator is still on its way: don't run the roller yet.");
      for (int i = 0; i < 100 && b.roller.volts == 0; i++) b.loop();
      assertTrue(Math.abs(b.elevatorMotor.meters - ElevatorPositions.CORAL_INTAKE.getPosition()) < 0.05, "Run the rollers once the elevator is down at CORAL_INTAKE.");
      double intakeVolts = V1_StackUpManipulatorConstants.VOLTAGES.INTAKE_VOLTS().get();
      assertEquals(intakeVolts, b.roller.volts, 1e-6, "At CORAL_INTAKE, run the manipulator's intake.");
      b.loop();
      assertEquals(12, b.funnelBench.roller.volts, 1e-6, "And the funnel's roller, together.");
      b.loops(20); // past the start-up current spike
      b.roller.torqueAmps = 60; // coral
      b.loops(3);
      assertFalse(c.isScheduled(), "Coral is in: the sequence ends.");
      assertFalse(RobotState.isIntakingCoral(), "Done: no longer intaking.");
      assertEquals(0, b.roller.volts, 1e-6, "The roller stops.");
    }
  }

  /** Runs the score sequence, recording the elevator's goals and the roller's voltages. */
  private static List<Double> score(StackBench b, ReefState level, boolean aligned, int loops, List<Double> volts) {
    RobotState.setReefHeight(level);
    List<Double> goals = new ArrayList<>();
    CommandScheduler.getInstance().schedule(V1_StackUpCompositeCommands.scoreCoralSequence(b.elevator, b.manipulator, () -> aligned));
    for (int i = 0; i < loops; i++) {
      b.loop();
      Double g = b.elevatorMotor.goalMeters;
      if (g != null && (goals.isEmpty() || !goals.get(goals.size() - 1).equals(g))) goals.add(g);
      volts.add(b.roller.volts);
    }
    return goals;
  }

  @Test
  @Tag("stack-score-sequence")
  @DisplayName("Not lined up: go to the height, but don't score")
  void waits() {
    try (StackBench b = new StackBench()) {
      List<Double> volts = new ArrayList<>();
      var goals = score(b, ReefState.L2, false, 40, volts);
      assertEquals(ElevatorPositions.L2.getPosition(), goals.get(goals.size() - 1), 1e-6, "With L2 picked, the elevator heads for L2.");
      assertTrue(volts.stream().allMatch(v -> v == 0), "Not lined up: don't spit the coral out.");
    }
  }

  @Test
  @Tag("stack-score-sequence")
  @DisplayName("Lined up at L2: at height, spit the coral out briefly")
  void scoresL2() {
    try (StackBench b = new StackBench()) {
      List<Double> volts = new ArrayList<>();
      score(b, ReefState.L2, true, 40, volts);
      double scoreVolts = V1_StackUpManipulatorConstants.VOLTAGES.SCORE_VOLTS().get();
      long scoring = volts.stream().filter(v -> v == scoreVolts).count();
      assertTrue(scoring >= 5 && scoring <= 10, "At L2, run the roller at the score voltage for 0.15 s (it ran " + scoring + " loops).");
      assertEquals(0, volts.get(volts.size() - 1), 1e-6, "Then stop.");
    }
  }

  @Test
  @Tag("stack-score-sequence")
  @DisplayName("L4: up through L3, then score longer, at the L4 voltage")
  void scoresL4() {
    try (StackBench b = new StackBench()) {
      b.elevatorMotor.metersPerLoop = 0.05;
      List<Double> volts = new ArrayList<>();
      var goals = score(b, ReefState.L4, true, 120, volts);
      int l3 = goals.indexOf(ElevatorPositions.L3.getPosition()), l4 = goals.indexOf(ElevatorPositions.L4.getPosition());
      assertTrue(l3 >= 0 && l4 > l3 && !goals.subList(0, l3).contains(ElevatorPositions.L4.getPosition()), "Going to L4 from below, head for L3 first, then L4 (goals: " + goals + ").");
      double l4Volts = V1_StackUpManipulatorConstants.VOLTAGES.L4_VOLTS().get();
      long scoring = volts.stream().filter(v -> v == l4Volts).count();
      assertTrue(scoring >= 15 && scoring <= 25, "At L4, run the roller at the L4 voltage for 0.4 s (it ran " + scoring + " loops).");
    }
  }
}
