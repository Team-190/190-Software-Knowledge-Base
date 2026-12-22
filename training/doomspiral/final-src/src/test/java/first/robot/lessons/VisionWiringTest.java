package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("vision-wiring")
@DisplayName("Vision: wiring it in")
class VisionWiringTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("On the real robot, vision has two Limelights")
  void twoLimelights() {
    for (int i = 0; i < 2; i++) {
      assertEquals("CameraStaticLimelight", realPart("vision.cameras[" + i + "]"), "On the real robot, camera " + i + " should be a static Limelight (shooter, climber).");
      assertEquals("CameraIOLimelight", realPart("vision.cameras[" + i + "].io"), "Each Limelight camera talks to a Limelight.");
    }
    assertNull(realPart("vision.cameras[2]"), "Two cameras, not more.");
  }
}
