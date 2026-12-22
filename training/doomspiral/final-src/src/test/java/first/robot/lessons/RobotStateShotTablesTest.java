package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

@Tag("robotstate-shot-tables")
@DisplayName("RobotState: the flywheel speed table")
class RobotStateShotTablesTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("It gives the speeds in the table, and blends between them")
  void interpolates() {
    InterpolatingTreeMap<Distance, AngularVelocity> table = Peek.staticField(V1_DoomSpiralRobotState.class, "shootSpeedTree");
    double a = 1.1038981214244048, b = 1.491203295344588; // 340 and 345 rad/s in the table
    assertEquals(340, table.get(Meters.of(a)).in(RadiansPerSecond), 1e-6, "At a distance in the table, the speed is the table's.");
    assertEquals(345, table.get(Meters.of(b)).in(RadiansPerSecond), 1e-6, "At a distance in the table, the speed is the table's.");
    assertEquals(342.5, table.get(Meters.of((a + b) / 2)).in(RadiansPerSecond), 1e-6, "Halfway between two distances, the speed is halfway between theirs.");
    assertEquals(341.25, table.get(Meters.of(a + (b - a) / 4)).in(RadiansPerSecond), 1e-6, "A quarter of the way, a quarter of the difference.");
  }
}
