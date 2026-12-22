package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import first.robot.subsystems.shared.vision.VisionConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("reef-limelights")
@DisplayName("The Limelights")
class LimelightsTest extends RedundancyLessonTest {
  @Test
  @DisplayName("On the real robot, there's a Limelight camera for each config")
  void cameras() {
    int n = VisionConstants.LIMELIGHTS.size();
    for (int i = 0; i < n; i++) {
      assertEquals("CameraStaticLimelight", realPart("vision.cameras[" + i + "]"), "Camera " + i + " should be a CameraStaticLimelight.");
      assertEquals("CameraIOLimelight", realPart("vision.cameras[" + i + "].io"), "Each Limelight camera talks through a CameraIOLimelight.");
    }
    assertNull(realPart("vision.cameras[" + n + "]"), "One camera per config in VisionConstants.LIMELIGHTS, no more.");
  }

  @Test
  @DisplayName("Each Limelight sends its pose estimates somewhere")
  void observers() {
    int n = VisionConstants.LIMELIGHTS.size();
    for (int i = 0; i < n; i++) {
      String observer = realPart("vision.cameras[" + i + "].poseObservers[0]");
      assertNotNull(observer, "Camera " + i + " has no pose observer: give it RobotState's field localizer.");
    }
  }
}
