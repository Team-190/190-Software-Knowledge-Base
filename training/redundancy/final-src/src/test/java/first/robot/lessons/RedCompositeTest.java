package first.robot.lessons;

import static first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.commands.CompositeCommands.V2_RedundancyCompositeCommands;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.kinematics.ChassisVelocities;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;

/** Redundancy's composite commands: station intake, scoring, and algae off the reef. */
class RedCompositeTest extends RedundancyLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void on() {
    if (drive == null) drive = new RecordingDrive();
    enable(RobotMode.TELEOPERATED);
  }

  @AfterEach
  void putBack() {
    RobotState.setReefHeight(ReefState.STOW);
    RobotState.setHasAlgae(false);
  }

  /** Schedules {@code command} and runs {@code loops} loops (calling {@code each} first), recording the goal each loop. */
  private static List<V2_RedundancySuperstructureStates> goals(RedSuperBench b, Command command, int loops, Runnable each) {
    List<V2_RedundancySuperstructureStates> seen = new ArrayList<>();
    CommandScheduler.getInstance().schedule(command);
    for (int i = 0; i < loops; i++) {
      each.run();
      b.loop();
      var g = b.superstructure.getTargetState();
      if (seen.isEmpty() || seen.get(seen.size() - 1) != g) seen.add(g);
    }
    return seen;
  }

  private static List<V2_RedundancySuperstructureStates> goals(RedSuperBench b, Command command, int loops) {
    return goals(b, command, loops, () -> {});
  }

  @Test
  @Tag("red-intake-sequence")
  @DisplayName("Station intake: forget algae, go to INTAKE_STATION until there's coral, then stow")
  void intake() {
    try (RedSuperBench b = new RedSuperBench()) {
      RobotState.setHasAlgae(true);
      Command c = V2_RedundancyCompositeCommands.intakeCoralDriverSequence(b.superstructure, b.parts.intake);
      goals(b, c, 5);
      assertFalse(RobotState.isHasAlgae(), "Intaking coral, the robot can't be holding algae: tell RobotState.");
      assertEquals(INTAKE_STATION, b.superstructure.getTargetState(), "While intaking, the superstructure's goal is INTAKE_STATION.");
      b.loops(20);
      assertEquals(INTAKE_STATION, b.superstructure.getTargetState(), "No coral yet: keep intaking.");
      b.parts.slide.torqueAmps = 40; // coral pushing on the intake
      b.loops(5);
      assertEquals(STOW_DOWN, b.superstructure.getTargetState(), "Coral's in: stow.");
      assertFalse(c.isScheduled(), "And the sequence is done.");
    }
  }

  private static Command score(RedSuperBench b, BooleanSupplier aligned) {
    return V2_RedundancyCompositeCommands.scoreCoralSequence(b.elevator, b.superstructure, aligned);
  }

  @Test
  @Tag("red-score-sequence")
  @DisplayName("Not lined up yet: raise to the level, but don't score")
  void waitsForAlign() {
    try (RedSuperBench b = new RedSuperBench()) {
      RobotState.setReefHeight(ReefState.L3);
      var seen = goals(b, score(b, () -> false), 60);
      assertEquals(L3, b.superstructure.getTargetState(), "With L3 picked, go up to L3 while lining up (goals: " + seen + ").");
      assertFalse(seen.contains(SCORE_L3), "Not lined up: don't score (goals: " + seen + ").");
    }
  }

  @Test
  @Tag("red-score-sequence")
  @DisplayName("Lined up at L3: raise, score, then stow")
  void scoresL3() {
    try (RedSuperBench b = new RedSuperBench()) {
      RobotState.setReefHeight(ReefState.L3);
      var seen = goals(b, score(b, () -> true), 150);
      int up = seen.indexOf(L3), scored = seen.indexOf(SCORE_L3);
      assertTrue(up >= 0 && scored > up, "Raise to L3, then score at SCORE_L3 (goals: " + seen + ").");
      assertEquals(STOW_DOWN, seen.get(seen.size() - 1), "After scoring at L3, stow (goals: " + seen + ").");
    }
  }

  @Test
  @Tag("red-score-sequence")
  @DisplayName("L4 goes up through L3, scores, and stays up")
  void scoresL4() {
    try (RedSuperBench b = new RedSuperBench()) {
      RobotState.setReefHeight(ReefState.L4);
      var seen = goals(b, score(b, () -> true), 150);
      assertEquals(L3, seen.get(seen.contains(START) ? 1 : 0), "Going to L4 from below, head for L3 first (goals: " + seen + ").");
      assertTrue(seen.contains(SCORE_L4), "Then score at L4 (goals: " + seen + ").");
      assertFalse(seen.indexOf(SCORE_L4) >= 0 && seen.subList(seen.indexOf(SCORE_L4), seen.size()).contains(STOW_DOWN), "After L4, don't stow: the next coral goes there too (goals: " + seen + ").");
    }
  }

  private static Command algae(RedSuperBench b, ReefState level) {
    return V2_RedundancyCompositeCommands.intakeAlgaeFromReefSequence(drive, b.superstructure, () -> level, new Camera[0]);
  }

  @Test
  @Tag("red-algae-sequence")
  @DisplayName("Algae from the reef: intake at the right level until there's algae, then stow up and back away")
  void algaeTop() {
    try (RedSuperBench b = new RedSuperBench()) {
      AlignBench a = new AlignBench(drive);
      a.atAlgae();
      assertTrue(RobotState.getReefAlignData().atAlgaeSetpoint(), "(The robot should be on the algae setpoint.)");
      Command c = algae(b, ReefState.ALGAE_INTAKE_TOP);
      goals(b, c, 10);
      assertEquals(INTAKE_REEF_L3, b.superstructure.getTargetState(), "The top algae: go to INTAKE_REEF_L3.");
      b.loops(20);
      assertEquals(INTAKE_REEF_L3, b.superstructure.getTargetState(), "No algae yet: keep intaking.");
      RobotState.setHasAlgae(true);
      drive.last = new ChassisVelocities();
      double fastestBack = 0;
      boolean stowedUp = false;
      for (int i = 0; i < 40; i++) {
        b.loop();
        fastestBack = Math.max(fastestBack, Math.abs(drive.last.vx));
        stowedUp |= b.superstructure.getTargetState() == STOW_UP;
      }
      assertTrue(stowedUp, "Holding algae, stow up (goal is " + b.superstructure.getTargetState() + ").");
      assertTrue(fastestBack > 0.5, "And back away from the reef for a moment.");
      assertFalse(c.isScheduled(), "Then the sequence is done.");
    }
  }

  @Test
  @Tag("red-algae-sequence")
  @DisplayName("The bottom algae: INTAKE_REEF_L2")
  void algaeBottom() {
    try (RedSuperBench b = new RedSuperBench()) {
      new AlignBench(drive).atAlgae();
      goals(b, algae(b, ReefState.ALGAE_INTAKE_BOTTOM), 10);
      assertEquals(INTAKE_REEF_L2, b.superstructure.getTargetState(), "The bottom algae: go to INTAKE_REEF_L2.");
    }
  }
}
