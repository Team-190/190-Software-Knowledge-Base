package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionPoseObservation;
import first.robot.v3_Horse.V3_HorseRobotState;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.linalg.VecBuilder;
import org.wpilib.system.Timer;

@Tag("50-vision-measurements")
@DisplayName("50 Vision: when to trust the camera")
class L50VisionMeasurementsTest extends HorseLessonTest {
  /** The robot thinks it's at x = 3 m; a camera very sure of itself says x = 3.5 m. */
  private static double afterSighting(double yawRadPerSec) {
    HorsePose.at(new Pose2d(3, 4, Rotation2d.ZERO), yawRadPerSec);
    VisionPoseObservation seen =
        new VisionPoseObservation(new Pose2d(3.5, 4, Rotation2d.ZERO), Set.of(1), Timer.getTimestamp(), VecBuilder.fill(0.01, 0.01, 0.01));
    V3_HorseRobotState.addLocalizerVisionMeasurement(List.of(seen));
    return V3_HorseRobotState.getGlobalPose().getX();
  }

  @Test
  @DisplayName("While the robot is still, a camera sighting corrects the pose")
  void trusted() {
    double x = afterSighting(0);
    assertTrue(x > 3.25, "The camera saw the robot at 3.5 m. The pose should move toward it, but it's still at " + x + " m.");
  }

  @Test
  @DisplayName("While the robot spins fast, camera sightings are ignored")
  void spinning() {
    assertEquals(3, afterSighting(Math.toRadians(90)), 0.01, "At 90°/s the picture is blurry. Don't use it.");
  }

  @Test
  @DisplayName("Turning slowly still lets the camera in")
  void slowTurn() {
    assertTrue(afterSighting(Math.toRadians(10)) > 3.25, "10°/s is slow enough to trust.");
  }
}
