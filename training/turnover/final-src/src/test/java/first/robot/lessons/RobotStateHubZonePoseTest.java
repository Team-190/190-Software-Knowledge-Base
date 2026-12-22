package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("robotstate-hub-zone-pose")
@DisplayName("RobotState: the hub zone's pose")
class RobotStateHubZonePoseTest extends TurnoverRobotStateTest {
  // Each set of AprilTags gives its own estimate of where the robot is. Here they disagree.
  private static final Pose2d GLOBAL = new Pose2d(3, 4, Rotation2d.ZERO);
  private static final Pose2d BLUE_HUB = new Pose2d(3.2, 4.1, Rotation2d.fromDegrees(2));
  private static final Pose2d RED_HUB = new Pose2d(2.9, 3.8, Rotation2d.fromDegrees(-3));

  @BeforeEach
  void disagree() {
    bench.at(GLOBAL);
    RobotStateBench.region(FieldConstants.AprilTags.blueHubTags).resetPose(BLUE_HUB);
    RobotStateBench.region(FieldConstants.AprilTags.redHubTags).resetPose(RED_HUB);
  }

  @Test
  @DisplayName("On blue, it's the estimate from the blue hub's tags")
  void blue() {
    RobotStateBench.alliance("blue");
    assertEquals(BLUE_HUB, V2_TurnoverRobotState.getHubZonePose(), "On the blue alliance, use the pose estimated in the blue hub zone.");
  }

  @Test
  @DisplayName("On red, it's the estimate from the red hub's tags")
  void red() {
    RobotStateBench.alliance("red");
    assertEquals(RED_HUB, V2_TurnoverRobotState.getHubZonePose(), "On the red alliance, use the pose estimated in the red hub zone.");
  }

  @Test
  @DisplayName("With no alliance yet, it's the global pose")
  void unknown() {
    RobotStateBench.alliance("none");
    assertEquals(GLOBAL, V2_TurnoverRobotState.getHubZonePose(), "With no alliance known, fall back to the global pose.");
  }
}
