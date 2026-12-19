package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-intake-at-goal")
@DisplayName("Intake: at goal")
class IntakeAtGoalTest extends DoomSpiralLessonTest {
  private final IntakeBench bench = new IntakeBench();

  private boolean atGoal(boolean linkage, boolean roller) {
    bench.linkage.atGoal = linkage;
    bench.roller.atGoal = roller;
    bench.loop();
    return bench.intake.atGoal();
  }

  @Test
  @DisplayName("With the linkage and the rollers both there, the intake is at its goal")
  void both() {
    assertTrue(atGoal(true, true), "Both parts are where they should be.");
  }

  @Test
  @DisplayName("With the linkage still moving, it isn't")
  void linkageMoving() {
    assertFalse(atGoal(false, true), "The linkage hasn't arrived yet.");
  }

  @Test
  @DisplayName("With the rollers not up to their voltage, it isn't")
  void rollersNot() {
    assertFalse(atGoal(true, false), "The rollers aren't there yet.");
  }
}
