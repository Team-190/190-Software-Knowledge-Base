package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.elevator.ElevatorConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.util.Units;

@Tag("reef-elevator-gearing")
@DisplayName("Elevator gearing")
class ElevatorGearingTest extends RedundancyLessonTest {
  @Test
  @DisplayName("The motors turn 4 times for each turn of the drum")
  void ratio() {
    assertEquals(4.0, ElevatorConstants.ELEVATOR_CONSTANTS.extensionGearRatio, 1e-9, "Read the gearbox in the comment above ElevatorConstants: motor turns per drum turn.");
  }

  @Test
  @DisplayName("The drum's radius, in meters")
  void drum() {
    assertEquals(Units.inchesToMeters(2.256 / 2), ElevatorConstants.ELEVATOR_CONSTANTS.drumRadius, 1e-4, "The comment gives the drum across (its diameter), in inches. GompeiLib wants the radius, in meters.");
  }
}
