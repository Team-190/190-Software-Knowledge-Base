package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("poot-manipulator-at-goal")
@DisplayName("Is the arm there?")
class ManipulatorAtGoalTest extends PootLessonTest {
  private static boolean at(double armDeg, double goalDeg) {
    ManipulatorBench b = new ManipulatorBench();
    b.arm.position = Rotation2d.fromDegrees(armDeg);
    b.loop();
    return b.manipulator.armAtGoal(Rotation2d.fromDegrees(goalDeg));
  }

  @Test
  @DisplayName("Within the tolerance (3°) counts, either side")
  void within() {
    assertTrue(at(61, 60), "1° past the goal is close enough.");
    assertTrue(at(59, 60), "1° short is close enough too.");
  }

  @Test
  @DisplayName("Further away doesn't count, either side")
  void outside() {
    assertFalse(at(80, 60), "20° past isn't there.");
    assertFalse(at(40, 60), "20° short isn't there either: compare the size of the error.");
  }

  @Test
  @DisplayName("179° and -179° are 2° apart")
  void wraps() {
    assertTrue(at(-179, 179), "Angles wrap: -179° is just past 179°, not 358° away.");
  }
}
