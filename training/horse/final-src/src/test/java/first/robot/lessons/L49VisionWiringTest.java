package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.vision.Vision;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraStaticLimelight;
import first.robot.v3_Horse.V3_HorseRobotContainer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("49-vision-wiring")
@DisplayName("49 Vision: cameras on the real robot")
class L49VisionWiringTest extends HorseLessonTest {
  @Test
  @DisplayName("On the real robot, vision uses both Limelights")
  void twoCameras() {
    Vision vision = V3_HorseRobotContainer.realVision(new RecordingDrive());
    assertNotNull(vision, "realVision() should build the cameras.");
    assertEquals(2, vision.getCameras().length, "Horse has two Limelights: the shooter's and the left one.");
    for (Object camera : vision.getCameras()) {
      assertInstanceOf(CameraStaticLimelight.class, camera, "Both are Limelights bolted to the robot (static).");
    }
  }
}
