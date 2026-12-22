package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("reef-elevator-at-goal")
@DisplayName("Is the elevator there?")
class ElevatorAtGoalTest extends RedundancyLessonTest {
  private static ElevatorBench at(double offsetMeters) {
    ElevatorBench b = new ElevatorBench();
    b.elevator.setPosition(ElevatorPositions.L3);
    b.motor.meters = ElevatorPositions.L3.getPosition() + offsetMeters;
    b.loop();
    return b;
  }

  @Test
  @DisplayName("Within the tolerance counts, above or below")
  void within() {
    assertTrue(at(-0.01).elevator.inTolerance(0.02), "1 cm short of the goal is within 2 cm.");
    assertTrue(at(0.01).elevator.inTolerance(0.02), "1 cm past the goal is within 2 cm too.");
  }

  @Test
  @DisplayName("Further than the tolerance doesn't count, above or below")
  void outside() {
    assertFalse(at(-0.05).elevator.inTolerance(0.02), "5 cm short isn't within 2 cm.");
    assertFalse(at(0.05).elevator.inTolerance(0.02), "5 cm past the goal isn't within 2 cm either: compare the size of the error.");
  }
}
