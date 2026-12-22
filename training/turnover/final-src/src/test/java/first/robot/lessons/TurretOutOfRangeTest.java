package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-turret-out-of-range")
@DisplayName("Turret: out of range")
class TurretOutOfRangeTest extends TurnoverLessonTest {
  private final TurretFake fake = new TurretFake();

  private boolean outAt(double deg, double degPerSec) {
    fake.angleDeg = deg;
    fake.velocityDegPerSec = degPerSec;
    fake.loop();
    return fake.turret.outOfRange();
  }

  @Test
  @DisplayName("In the middle of its range, standing still, it isn't out of range")
  void middle() {
    assertFalse(outAt(TurretFake.middleDeg(), 0), "Halfway between the limits is fine.");
    assertFalse(outAt(TurretFake.minDeg() + 30, 0), "30° inside the low limit is fine.");
    assertFalse(outAt(TurretFake.maxDeg() - 30, 0), "30° inside the high limit is fine.");
  }

  @Test
  @DisplayName("At or past either limit, it's out of range")
  void atLimits() {
    assertTrue(outAt(TurretFake.minDeg(), 0), "At the low limit: out of range.");
    assertTrue(outAt(TurretFake.minDeg() - 10, 0), "Past the low limit: out of range.");
    assertTrue(outAt(TurretFake.maxDeg(), 0), "At the high limit: out of range.");
    assertTrue(outAt(TurretFake.maxDeg() + 10, 0), "Past the high limit: out of range.");
  }

  @Test
  @DisplayName("Close to a limit and turning toward it fast, it's out of range already")
  void aboutToPass() {
    assertTrue(outAt(TurretFake.minDeg() + 5, -200), "5° from the low limit and turning toward it at 200°/s: it gets there in a moment, so count it now.");
    assertTrue(outAt(TurretFake.maxDeg() - 5, 200), "5° from the high limit and turning toward it at 200°/s: count it now.");
  }

  @Test
  @DisplayName("Close to a limit but turning away from it, it isn't")
  void turningAway() {
    assertFalse(outAt(TurretFake.minDeg() + 5, 200), "Turning away from the low limit is fine.");
    assertFalse(outAt(TurretFake.maxDeg() - 5, -200), "Turning away from the high limit is fine.");
  }
}
