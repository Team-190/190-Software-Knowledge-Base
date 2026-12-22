package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("poot-intake-has-coral")
@DisplayName("Does the intake have coral?")
class IntakeHasCoralTest extends PootLessonTest {
  private static IntakeBench seeing(boolean left, boolean right) {
    IntakeBench b = new IntakeBench();
    b.left = left;
    b.right = right;
    b.loop();
    return b;
  }

  @Test
  @DisplayName("Locked: both sensors see it")
  void locked() {
    assertEquals(true, seeing(true, true).intake.hasCoralLocked(), "Both sensors see coral: it's locked in.");
    assertEquals(false, seeing(true, false).intake.hasCoralLocked(), "Only the left sensor sees it: not locked yet.");
    assertEquals(false, seeing(false, true).intake.hasCoralLocked(), "Only the right sensor sees it: not locked yet.");
    assertEquals(false, seeing(false, false).intake.hasCoralLocked(), "Neither sensor sees anything.");
  }

  @Test
  @DisplayName("Loose: either sensor sees it")
  void loose() {
    assertEquals(true, seeing(true, false).intake.hasCoralLoose(), "The left sensor sees coral: there's some, loosely.");
    assertEquals(true, seeing(false, true).intake.hasCoralLoose(), "The right sensor sees coral.");
    assertEquals(true, seeing(true, true).intake.hasCoralLoose(), "Both see it: that counts too.");
    assertEquals(false, seeing(false, false).intake.hasCoralLoose(), "Neither sensor sees anything.");
  }
}
