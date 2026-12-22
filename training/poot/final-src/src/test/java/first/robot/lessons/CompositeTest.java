package first.robot.lessons;

import static first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.commands.CompositeCommands.V3_PootCompositeCommands;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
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
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

/** Poot's commands that tie the drive, the superstructure and RobotState together. */
class CompositeTest extends PootLessonTest {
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

  /** Schedules {@code command} and runs {@code loops} loops, recording the superstructure's goal each loop. */
  private static List<V3_PootSuperstructureStates> goals(SuperBench b, Command command, int loops) {
    List<V3_PootSuperstructureStates> seen = new ArrayList<>();
    CommandScheduler.getInstance().schedule(command);
    for (int i = 0; i < loops; i++) {
      b.loop();
      var g = b.superstructure.getTargetState();
      if (seen.isEmpty() || seen.get(seen.size() - 1) != g) seen.add(g);
    }
    return seen;
  }

  @Test
  @Tag("poot-intake-sequence")
  @DisplayName("Driver intake: forget any algae and head for GROUND_INTAKE")
  void intake() {
    try (SuperBench b = new SuperBench()) {
      RobotState.setHasAlgae(true);
      goals(b, V3_PootCompositeCommands.intakeCoralDriverSequence(b.superstructure, b.intakeBench.intake, b.manipulatorBench.manipulator), 3);
      assertFalse(RobotState.isHasAlgae(), "Intaking coral, the robot can't be holding algae: tell RobotState.");
      assertEquals(GROUND_INTAKE, b.superstructure.getTargetState(), "While intaking, the superstructure's goal is GROUND_INTAKE.");
      assertTrue(b.until(GROUND_INTAKE, 400), "And it gets there (visited " + b.visited + ").");
    }
  }

  @Test
  @Tag("poot-score-sequence")
  @DisplayName("L1 goes straight to L1_SCORE")
  void l1() {
    try (SuperBench b = new SuperBench()) {
      RobotState.setReefHeight(ReefState.L1);
      new AlignBench(drive).from(new Translation2d(0.3, 0.3));
      RobotState.setReefHeight(ReefState.L1);
      goals(b, V3_PootCompositeCommands.optimalAutoScoreCoralSequence(drive, b.superstructure), 3);
      assertEquals(L1_SCORE, b.superstructure.getTargetState(), "L1 scores from the intake: go to L1_SCORE.");
    }
  }

  @Test
  @Tag("poot-score-sequence")
  @DisplayName("Away from the post: raise to the level and line up, but don't score yet")
  void aligning() {
    try (SuperBench b = new SuperBench()) {
      new AlignBench(drive).from(new Translation2d(0.3, -0.3));
      drive.last = new ChassisVelocities();
      var seen = goals(b, V3_PootCompositeCommands.optimalAutoScoreCoralSequence(drive, b.superstructure), 10);
      assertEquals(L3, b.superstructure.getTargetState(), "With L3 picked, the superstructure should go up to L3 while the robot lines up (goals: " + seen + ").");
      assertTrue(Math.hypot(drive.last.vx, drive.last.vy) > 0.05, "The robot is 0.4 m from the post: it should be driving onto it.");
    }
  }

  @Test
  @Tag("poot-score-sequence")
  @DisplayName("On the post: raise, then score")
  void scores() {
    try (SuperBench b = new SuperBench()) {
      AlignBench a = new AlignBench(drive).from(new Translation2d(0, 0));
      assertTrue(RobotState.getReefAlignData().atCoralSetpoint(), "(The robot should be on the post.)");
      var seen = goals(b, V3_PootCompositeCommands.optimalAutoScoreCoralSequence(drive, b.superstructure), 10);
      assertEquals(L3_SCORE, b.superstructure.getTargetState(), "Lined up at L3, the superstructure should score: L3_SCORE (goals: " + seen + ").");
      assertTrue(seen.indexOf(L3) >= 0 && seen.indexOf(L3) < seen.indexOf(L3_SCORE), "Raise to L3 first, then score (goals: " + seen + ").");
    }
  }

  @Test
  @Tag("poot-dynamic-height")
  @DisplayName("At a reef level, picking another one moves there now")
  void dynamicAtLevel() {
    try (SuperBench b = new SuperBench()) {
      RobotState.setReefHeight(ReefState.L3);
      b.goal(L3);
      assertTrue(b.until(L3, 400), "(It should get to L3 first.)");
      goals(b, V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L4, b.superstructure), 3);
      assertEquals(ReefState.L4, RobotState.getOIData().currentReefHeight(), "The selected height should now be L4.");
      assertEquals(L4, b.superstructure.getTargetState(), "Already at a reef level, the superstructure should go to L4 right away.");
    }
  }

  @Test
  @Tag("poot-dynamic-height")
  @DisplayName("Stowed, picking a level only changes the selection")
  void dynamicStowed() {
    try (SuperBench b = new SuperBench()) {
      b.goal(STOW_DOWN);
      assertTrue(b.until(STOW_DOWN, 400), "(It should get to STOW_DOWN first.)");
      goals(b, V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L4, b.superstructure), 3);
      assertNotEquals(L4, b.superstructure.getTargetState(), "Stowed, the robot shouldn't raise just because a level was picked.");
    }
  }
}
