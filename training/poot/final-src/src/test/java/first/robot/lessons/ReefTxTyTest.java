package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.GompeiVisionConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionMultiTxTyObservation;
import first.robot.RobotState;
import first.robot.subsystems.shared.vision.VisionConstants;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Pose3d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.system.Timer;

/**
 * The camera looks straight at a reef tag (tx = 0, ty = 0) from a known spot, so the robot's true
 * pose is known; the reef pose starts 0.4 m off and should move toward it.
 */
@Tag("poot-reef-txty")
@DisplayName("Reef tags to a robot position")
class ReefTxTyTest extends PootLessonTest {
  static final int TAG = 18;
  static final double FLOOR_DISTANCE = 1.5;

  @BeforeEach
  void blue() {
    StateBench.alliance("blue");
  }

  /** Where the robot is when {@code camera} looks straight at tag {@code tag} from FLOOR_DISTANCE away (along the floor). */
  static Pose2d truth(GompeiVisionConfig camera, int tag) {
    Pose2d tagPose = RobotState.FIELD.get().getTagPose(tag).orElseThrow().toPose2d();
    Rotation2d look = tagPose.getRotation().plus(Rotation2d.PI); // looking at the tag's face
    Pose2d cameraOnField = new Pose2d(tagPose.getTranslation().minus(new org.wpilib.math.geometry.Translation2d(FLOOR_DISTANCE, look)), look);
    Pose2d mount = camera.robotRelativePose().toPose2d();
    return cameraOnField.transformBy(new Transform2d(mount.getTranslation(), mount.getRotation()).inverse());
  }

  /** What the camera reports: tag straight ahead (tx = ty = 0), at the straight-line distance. */
  static VisionMultiTxTyObservation sighting(GompeiVisionConfig camera, int tag) {
    double pitch = camera.robotRelativePose().getRotation().getY();
    double distance = FLOOR_DISTANCE / Math.cos(pitch);
    return new VisionMultiTxTyObservation(tag, new double[] {0}, new double[] {0}, distance, Timer.getTimestamp(), Pose3d.ZERO);
  }

  /** Off by 0.4 m, same heading. */
  static Pose2d off(Pose2d truth) {
    return new Pose2d(truth.getX() + 0.3, truth.getY() - 0.27, truth.getRotation());
  }

  private static GompeiVisionConfig camera() {
    return VisionConstants.POOT_CAMERAS.get(0);
  }

  private static void see(int tag, int times) {
    for (int i = 0; i < times; i++) {
      StateBench.loop();
      RobotState.addReefLocalizerTxTyObservations(List.of(sighting(camera(), tag)), camera());
    }
  }

  @Test
  @DisplayName("Seeing a reef tag pulls the reef pose toward where the robot really is")
  void pullsReef() {
    Pose2d truth = truth(camera(), TAG);
    StateBench.place(off(truth));
    double before = RobotState.getRobotPoseReef().getTranslation().getDistance(truth.getTranslation());
    see(TAG, 10);
    double after = RobotState.getRobotPoseReef().getTranslation().getDistance(truth.getTranslation());
    assertTrue(after < before * 0.7, "The reef pose was " + before + " m from where the camera puts the robot, and is still " + after + " m away. Work out the robot's position from the tag and give it to the reef localizer.");
  }

  @Test
  @DisplayName("Tag sightings don't turn the robot, and don't move the field pose")
  void onlyPosition() {
    Pose2d truth = truth(camera(), TAG);
    StateBench.place(off(truth));
    Pose2d field = RobotState.getRobotPoseField();
    double heading = RobotState.getRobotPoseReef().getRotation().getDegrees();
    see(TAG, 10);
    assertEquals(heading, RobotState.getRobotPoseReef().getRotation().getDegrees(), 0.5, "One tag's angles can't tell the heading well: keep the gyro's (an infinite heading standard deviation).");
    assertEquals(0, RobotState.getRobotPoseField().getTranslation().getDistance(field.getTranslation()), 0.01, "These sightings are for the reef localizer only.");
  }

  @Test
  @DisplayName("Tags that aren't on a reef are ignored")
  void otherTags() {
    Pose2d truth = truth(camera(), 13); // a coral station tag
    StateBench.place(off(truth));
    Pose2d reef = RobotState.getRobotPoseReef();
    see(13, 10);
    assertEquals(0, RobotState.getRobotPoseReef().getTranslation().getDistance(reef.getTranslation()), 0.01, "Tag 13 is on a coral station, not the reef. Only reef tags (FieldConstants.validTags) count.");
  }
}
