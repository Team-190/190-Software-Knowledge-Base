package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("49-vision-wiring")
@DisplayName("49 Vision: cameras on the real robot")
class L49VisionWiringTest extends HorseLessonTest {
  @Test
  @DisplayName("On the real robot, vision uses both Limelights")
  void twoCameras() {
    for (int i = 0; i < 2; i++) {
      assertEquals(
          "CameraStaticLimelight",
          realPart("vision.cameras[" + i + "]"),
          "Horse has two Limelights, the shooter's and the left one, both bolted to the robot (static).");
    }
    assertNull(realPart("vision.cameras[2]"), "Horse has only two cameras.");
  }
}
