package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.turret.Turret;
import java.lang.reflect.Method;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.units.measure.Angle;

@Tag("shared-turret-closest")
@DisplayName("Turret: the closest way to point there")
class TurretClosestTest extends TurnoverLessonTest {
  private static double closest(double targetDeg, double currentDeg) throws Exception {
    Method m = Turret.class.getDeclaredMethod("findClosest", Angle.class, Angle.class);
    m.setAccessible(true);
    return ((Angle) m.invoke(null, Degrees.of(targetDeg), Degrees.of(currentDeg))).in(Degrees);
  }

  @ParameterizedTest(name = "target {0}°, turret at {1}° → {2}°")
  @CsvSource({
    "10, 0, 10",
    "10, 370, 370",
    "170, -170, -190",
    "-100, 600, 620",
    "90, 100, 90",
    "0, 350, 360",
    "45, 405, 405"
  })
  @DisplayName("Of all the angles pointing the same way as the target, it picks the nearest to where the turret is")
  void nearest(double target, double current, double expected) throws Exception {
    assertEquals(
        expected,
        closest(target, current),
        1e-6,
        "Add or take away whole turns from the target until it's as close as it can be to the turret's angle.");
  }
}
