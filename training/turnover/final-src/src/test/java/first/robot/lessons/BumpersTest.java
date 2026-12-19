package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v2_Turnover.V2_TurnoverConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.util.Units;

@Tag("bumpers")
@DisplayName("Bumpers")
class BumpersTest extends TurnoverLessonTest {
  @Test
  @DisplayName("The drive knows how wide Turnover's bumpers are")
  void width() {
    assertEquals(
        Units.inchesToMeters(37.5),
        V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.bumperWidth(),
        0.002,
        "Width is side to side, bumper to bumper. WPILib works in meters.");
  }

  @Test
  @DisplayName("The drive knows how long Turnover's bumpers are")
  void length() {
    assertEquals(
        Units.inchesToMeters(28.5),
        V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.bumperLength(),
        0.002,
        "Length is front to back, bumper to bumper. WPILib works in meters.");
  }
}
