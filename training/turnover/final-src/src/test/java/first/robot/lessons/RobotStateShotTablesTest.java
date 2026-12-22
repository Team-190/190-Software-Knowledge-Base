package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.RotationsPerSecond;

import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

@Tag("robotstate-shot-tables")
@DisplayName("RobotState: shot tables")
class RobotStateShotTablesTest extends TurnoverRobotStateTest {
  private static double speedAt(double meters) {
    InterpolatingTreeMap<Distance, AngularVelocity> tree = Peek.staticField(V2_TurnoverRobotState.class, "shootSpeedTree");
    return tree.get(Meters.of(meters)).in(RotationsPerSecond);
  }

  @Test
  @DisplayName("At a distance in the table, the flywheel speed is the table's")
  void atKey() {
    assertEquals(26, speedAt(2.984916), 1e-6, "At 2.984916 m the table says 26 rotations per second.");
    assertEquals(29.5, speedAt(4.034540), 1e-6, "At 4.034540 m the table says 29.5 rotations per second.");
  }

  @Test
  @DisplayName("Between two distances, the speed is in between, in proportion")
  void between() {
    double halfway = (2.984916 + 3.582623) / 2;
    assertEquals(27, speedAt(halfway), 1e-6, "Halfway from 26 to 28 rotations per second is 27.");
    double quarter = 4.497936 + (5.015775 - 4.497936) / 4;
    assertEquals(31.625, speedAt(quarter), 1e-6, "A quarter of the way from 31 to 33.5 is 31.625.");
  }

  @Test
  @DisplayName("Past either end of the table, it uses the end's speed")
  void ends() {
    assertEquals(23, speedAt(0.5), 1e-6, "Closer than the table goes: use the closest entry.");
    assertEquals(35, speedAt(8), 1e-6, "Farther than the table goes: use the farthest entry.");
  }
}
