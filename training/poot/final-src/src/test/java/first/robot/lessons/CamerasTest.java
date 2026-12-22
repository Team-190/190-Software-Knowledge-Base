package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.vision.Vision;
import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.GompeiVisionConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionMultiTxTyObservation;
import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionPoseObservation;
import first.robot.RobotState;
import first.robot.subsystems.shared.vision.VisionConstants;
import first.robot.testing.Peek;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.linalg.VecBuilder;
import org.wpilib.system.Timer;

@Tag("poot-cameras")
@DisplayName("Poot's cameras")
class CamerasTest extends PootLessonTest {
  @BeforeEach
  void blue() {
    StateBench.alliance("blue");
  }

  private static Camera[] cameras() {
    Vision vision = simPart("vision");
    return vision.getCameras();
  }

  @Test
  @DisplayName("On the real robot, there's a GompeiVision camera for each camera config")
  void real() {
    int n = VisionConstants.POOT_CAMERAS.size();
    for (int i = 0; i < n; i++) {
      assertEquals("CameraGompeiVision", realPart("vision.cameras[" + i + "]"), "Camera " + i + " should be a CameraGompeiVision.");
      assertEquals("CameraIOGompeiVision", realPart("vision.cameras[" + i + "].io"), "Each GompeiVision camera talks through a CameraIOGompeiVision.");
    }
    assertNull(realPart("vision.cameras[" + n + "]"), "One camera per config in VisionConstants.POOT_CAMERAS, no more.");
  }

  @Test
  @DisplayName("Each camera's poses reach the field localizer")
  void poses() {
    Camera[] cams = cameras();
    assertEquals(VisionConstants.POOT_CAMERAS.size(), cams.length, "Build one camera per config.");
    for (Camera c : cams) {
      StateBench.place(StateBench.pose(3, 3, 0));
      List<Consumer<List<VisionPoseObservation>>> observers = Peek.field(c, "poseObservers");
      var seen = List.of(new VisionPoseObservation(StateBench.pose(3.5, 3, 0), Set.of(18), Timer.getTimestamp(), VecBuilder.fill(0.01, 0.01, 0.01)));
      observers.forEach(o -> o.accept(seen));
      assertTrue(RobotState.getRobotPoseField().getX() > 3.3, "Camera " + c.getName() + "'s pose estimates should go to RobotState's field localizer.");
    }
  }

  @Test
  @DisplayName("Each camera's reef tag sightings reach the reef localizer, with that camera's mounting")
  void sightings() {
    Camera[] cams = cameras();
    assertEquals(VisionConstants.POOT_CAMERAS.size(), cams.length, "Build one camera per config.");
    for (int i = 0; i < cams.length; i++) {
      GompeiVisionConfig config = VisionConstants.POOT_CAMERAS.get(i);
      Pose2d truth = ReefTxTyTest.truth(config, ReefTxTyTest.TAG);
      StateBench.place(ReefTxTyTest.off(truth));
      double before = RobotState.getRobotPoseReef().getTranslation().getDistance(truth.getTranslation());
      List<Consumer<List<VisionMultiTxTyObservation>>> observers = Peek.field(cams[i], "multiTxTyObservers");
      for (int k = 0; k < 10; k++) {
        StateBench.loop();
        var seen = List.of(ReefTxTyTest.sighting(config, ReefTxTyTest.TAG));
        observers.forEach(o -> o.accept(seen));
      }
      double after = RobotState.getRobotPoseReef().getTranslation().getDistance(truth.getTranslation());
      assertTrue(after < before * 0.7, "Camera " + cams[i].getName() + " (" + config.key() + "): its tag sightings should reach the reef localizer, worked out with its own config.");
    }
  }
}
