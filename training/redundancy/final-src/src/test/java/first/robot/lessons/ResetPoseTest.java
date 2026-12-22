package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.RobotState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.system.Timer;

@Tag("reef-reset-pose")
@DisplayName("Resetting the pose")
class ResetPoseTest extends RedundancyLessonTest {
  private static final Pose2d THERE = StateBench.pose(5, 2, 40);

  @BeforeEach
  void start() {
    StateBench.alliance("blue");
    StateBench.place(StateBench.pose(2, 6, -20));
    StateBench.loop(StateBench.gyro(), 0.3, Rotation2d.ZERO);
  }

  private static void near(Pose2d expected, Pose2d actual, String message) {
    assertEquals(expected.getX(), actual.getX(), 0.03, message + " (x)");
    assertEquals(expected.getY(), actual.getY(), 0.03, message + " (y)");
    assertEquals(expected.getRotation().getDegrees(), actual.getRotation().getDegrees(), 0.5, message + " (heading)");
  }

  @Test
  @DisplayName("After a reset, both poses are where you said")
  void bothPoses() {
    RobotState.resetRobotPose(THERE);
    StateBench.loop();
    near(THERE, RobotState.getRobotPoseField(), "The field pose should be the pose you reset to.");
    near(THERE, RobotState.getRobotPoseReef(), "The reef pose should be the pose you reset to as well.");
  }

  @Test
  @DisplayName("The robot keeps driving from the new pose")
  void drivesOn() {
    RobotState.resetRobotPose(THERE);
    StateBench.loop(StateBench.gyro(), 0.5, Rotation2d.ZERO);
    Pose2d expected = THERE.transformBy(new org.wpilib.math.geometry.Transform2d(0.5, 0, Rotation2d.ZERO));
    near(expected, RobotState.getRobotPoseField(), "Rolling forward 0.5 m after the reset should move 0.5 m the way the robot now faces.");
    near(expected, RobotState.getRobotPoseReef(), "Same for the reef pose.");
  }

  @Test
  @DisplayName("Remembered poses from before the reset are forgotten")
  void forgetsOld() {
    RobotState.resetRobotPose(THERE);
    StateBench.loop();
    near(THERE, RobotState.getBufferedPose(Timer.getTimestamp() - 0.01).orElse(Pose2d.ZERO), "A camera picture taken just before the reset would look up a pose halfway between the old spot and the new one. Clear what RobotState remembers.");
  }
}
