package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.subsystems.shared.elevator.ElevatorConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("reef-elevator-reef-height")
@DisplayName("Reef level to elevator height")
class ElevatorReefHeightTest extends RedundancyLessonTest {
  @Test
  @DisplayName("Each reef level goes to its height in the table")
  void eachLevel() {
    for (ReefState level : new ReefState[] {ReefState.L1, ReefState.L2, ReefState.L3, ReefState.L4, ReefState.ALGAE_INTAKE_TOP, ReefState.STOW}) {
      ElevatorBench b = new ElevatorBench();
      b.elevator.setPosition(() -> level);
      b.loop();
      var expected = ElevatorConstants.REEF_STATE_ELEVATOR_POSITION_MAP.get(level);
      assertEquals(expected, b.elevator.getPosition(), "For " + level + ", look up the named height in REEF_STATE_ELEVATOR_POSITION_MAP.");
      assertEquals(expected.getPosition(), b.motor.goalMeters, 1e-6, "For " + level + ", the elevator should head for " + expected + ".");
    }
  }
}
