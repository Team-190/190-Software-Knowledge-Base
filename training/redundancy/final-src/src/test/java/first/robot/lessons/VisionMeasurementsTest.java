package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionPoseObservation;
import first.robot.RobotState;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.linalg.VecBuilder;
import org.wpilib.system.Timer;

@Tag("reef-vision-measurements")
@DisplayName("Camera poses")
class VisionMeasurementsTest extends RedundancyLessonTest {
  @BeforeEach
  void start() {
    StateBench.alliance("blue");
    StateBench.place(StateBench.pose(3, 3, 0));
  }

  private static VisionPoseObservation seen(Pose2d pose) {
    return new VisionPoseObservation(pose, Set.of(18), Timer.getTimestamp(), VecBuilder.fill(0.01, 0.01, 0.01));
  }

  @Test
  @DisplayName("A camera's pose pulls the field pose toward it")
  void pullsField() {
    RobotState.addFieldLocalizerVisionMeasurements(List.of(seen(StateBench.pose(3.5, 3, 0))));
    double x = RobotState.getRobotPoseField().getX();
    assertTrue(x > 3.3, "A trusted camera said x = 3.5, but the field pose stayed at x = " + x + ". Give each observation to the field localizer.");
  }

  @Test
  @DisplayName("Camera poses don't move the reef pose")
  void notReef() {
    RobotState.addFieldLocalizerVisionMeasurements(List.of(seen(StateBench.pose(3.5, 3, 0))));
    assertEquals(3, RobotState.getRobotPoseReef().getX(), 0.01, "Full-field poses are for the field localizer only. The reef pose gets its own tag sightings.");
  }

  @Test
  @DisplayName("An empty (zero) pose is ignored")
  void skipsZero() {
    RobotState.addFieldLocalizerVisionMeasurements(List.of(seen(Pose2d.ZERO), seen(StateBench.pose(3, 3, 0))));
    Pose2d p = RobotState.getRobotPoseField();
    assertTrue(p.getTranslation().getDistance(StateBench.pose(3, 3, 0).getTranslation()) < 0.05, "A camera that saw nothing reports (0, 0). That isn't a place the robot is: skip it. The pose moved to " + p + ".");
  }
}
