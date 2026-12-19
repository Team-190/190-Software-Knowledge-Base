package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.V3_HorseConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.util.Units;

@Tag("06-bumpers")
@DisplayName("06 Bumpers")
class L06BumpersTest extends HorseLessonTest {
  @Test
  @DisplayName("The drive knows how wide Horse's bumpers are")
  void width() {
    assertEquals(
        Units.inchesToMeters(34.25),
        V3_HorseConstants.DRIVE_CONSTANTS.driveConfig.bumperWidth(),
        0.002,
        "Width is side to side, bumper to bumper. WPILib works in meters.");
  }

  @Test
  @DisplayName("The drive knows how long Horse's bumpers are")
  void length() {
    assertEquals(
        Units.inchesToMeters(32.25),
        V3_HorseConstants.DRIVE_CONSTANTS.driveConfig.bumperLength(),
        0.002,
        "Length is front to back, bumper to bumper. WPILib works in meters.");
  }
}
