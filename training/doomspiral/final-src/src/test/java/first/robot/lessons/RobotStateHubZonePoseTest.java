package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;

@Tag("robotstate-hub-zone-pose")
@DisplayName("RobotState: the hub zone's pose")
class RobotStateHubZonePoseTest extends DoomSpiralRobotStateTest {
  // Each set of AprilTags gives its own estimate of where the robot is. Here they disagree.
  private static final Pose2d GLOBAL = DoomRobotStateBench.pose(3, 4, 0);
  private static final Pose2d BLUE_HUB = DoomRobotStateBench.pose(3.2, 4.1, 2);
  private static final Pose2d RED_HUB = DoomRobotStateBench.pose(2.9, 3.8, -3);

  @BeforeEach
  void disagree() {
    bench.at(GLOBAL);
    DoomRobotStateBench.region(FieldConstants.AprilTags.blueHubTags).resetPose(BLUE_HUB);
    DoomRobotStateBench.region(FieldConstants.AprilTags.redHubTags).resetPose(RED_HUB);
  }

  @Test
  @DisplayName("On blue, it's the estimate from the blue hub's tags")
  void blue() {
    DoomRobotStateBench.alliance("blue");
    assertEquals(BLUE_HUB, V1_DoomSpiralRobotState.getHubZonePose(), "On the blue alliance, use the pose estimated in the blue hub zone.");
  }

  @Test
  @DisplayName("On red, it's the estimate from the red hub's tags")
  void red() {
    DoomRobotStateBench.alliance("red");
    assertEquals(RED_HUB, V1_DoomSpiralRobotState.getHubZonePose(), "On the red alliance, use the pose estimated in the red hub zone.");
  }

  @Test
  @DisplayName("With no alliance yet, it's the global pose")
  void unknown() {
    DoomRobotStateBench.alliance("none");
    assertEquals(GLOBAL, V1_DoomSpiralRobotState.getHubZonePose(), "With no alliance known, fall back to the global pose.");
  }
}
