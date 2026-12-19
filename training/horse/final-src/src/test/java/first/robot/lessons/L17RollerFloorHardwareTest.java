package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("17-rollerfloor-hardware")
@DisplayName("17 Roller floor: the hardware")
class L17RollerFloorHardwareTest extends HorseLessonTest {
  @Test
  @DisplayName("The roller floor's leader motor has the CAN ID from the wiring diagram")
  void leader() {
    assertEquals(31, V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS.leaderCANID, "Check the wiring diagram in the lesson.");
  }

  @Test
  @DisplayName("The second motor follows the leader")
  void follower() {
    assertEquals(
        Set.of(32),
        V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS.alignedFollowerCANIDs,
        "Both motors spin the same way, so the follower is aligned with the leader.");
  }

  @Test
  @DisplayName("The gear ratio matches the gears: 84 teeth driven by 16")
  void gearRatio() {
    assertEquals(
        84.0 / 16,
        V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS.rollerMotorGearRatio,
        1e-6,
        "The ratio is motor turns per roller turn: the big gear's teeth over the small gear's.");
  }
}
