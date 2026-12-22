package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.drive.DriveConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.util.Units;

@Tag("reef-bumpers")
@DisplayName("Bumpers and track width")
class BumpersTest extends RedundancyLessonTest {
  private static final double BUMPERS_IN = 34.5;
  private static final double TRACK_IN = 22.75;

  @Test
  @DisplayName("The drive knows the bumpers' width and length, in meters")
  void bumpers() {
    assertEquals(Units.inchesToMeters(BUMPERS_IN), DriveConstants.DRIVE_CONFIG.bumperWidth(), 0.002, "Bumper width: side to side, bumper to bumper, in meters (it was measured in inches).");
    assertEquals(Units.inchesToMeters(BUMPERS_IN), DriveConstants.DRIVE_CONFIG.bumperLength(), 0.002, "Bumper length: front to back, in meters.");
  }

  @Test
  @DisplayName("The drive knows the track width, in meters")
  void track() {
    assertEquals(Units.inchesToMeters(TRACK_IN), DriveConstants.DRIVE_CONFIG.trackWidth(), 0.002, "Track width: left wheels to right wheels (wheel centers), in meters.");
  }
}
