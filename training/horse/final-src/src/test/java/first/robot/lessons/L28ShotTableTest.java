package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

@Tag("28-shot-table")
@DisplayName("28 Shooter: the shot table")
class L28ShotTableTest extends HorseLessonTest {
  private static final InterpolatingTreeMap<Distance, Rotation2d> ANGLES =
      Peek.staticField(V3_HorseRobotState.class, "shootAngleTree");
  private static final InterpolatingTreeMap<Distance, AngularVelocity> SPEEDS =
      Peek.staticField(V3_HorseRobotState.class, "shootSpeedTree");

  private static void shot(double meters, double degrees, double radPerSec) {
    Rotation2d angle = ANGLES.get(Meters.of(meters));
    AngularVelocity speed = SPEEDS.get(Meters.of(meters));
    assertNotNull(angle, "The angle table has nothing in it yet.");
    assertNotNull(speed, "The speed table has nothing in it yet.");
    assertEquals(degrees, angle.getDegrees(), 0.05, "Wrong hood angle at " + meters + " m. Check that row of the table.");
    assertEquals(radPerSec, speed.in(RadiansPerSecond), 0.5, "Wrong flywheel speed at " + meters + " m. Check that row of the table.");
  }

  @Test
  @DisplayName("Every measured shot is in the table")
  void measured() {
    shot(1.090, 0.17, 140);
    shot(1.348, 4.0, 140);
    shot(1.661, 8.0, 145);
    shot(2.0, 10.0, 160);
    shot(2.49, 14.0, 165);
    shot(3.0, 18.0, 165);
    shot(3.5, 22.0, 165);
    shot(4.0, 21.3, 185);
    shot(4.5, 21.3, 190);
  }

  @Test
  @DisplayName("Between two measured distances, the shot is in between")
  void between() {
    shot(2.245, 12.0, 162.5);
  }
}
