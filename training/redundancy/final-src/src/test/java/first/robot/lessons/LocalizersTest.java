package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.RobotState;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.system.Timer;

@Tag("reef-localizers")
@DisplayName("Keeping track of the pose")
class LocalizersTest extends RedundancyLessonTest {
  @BeforeEach
  void start() {
    StateBench.alliance("blue");
    StateBench.place(StateBench.pose(3, 3, 0));
  }

  @Test
  @DisplayName("Rolling the wheels 1 m forward moves the field pose and the reef pose 1 m")
  void drivesForward() {
    StateBench.loop(StateBench.gyro(), 1.0, Rotation2d.ZERO);
    assertEquals(4, RobotState.getRobotPoseField().getX(), 0.05, "The field pose should move with the wheels: give it the new wheel distances every loop.");
    assertEquals(4, RobotState.getRobotPoseReef().getX(), 0.05, "The reef pose has its own estimator, and it needs the wheels too.");
  }

  @Test
  @DisplayName("Turning the gyro turns both poses")
  void turns() {
    StateBench.loop(StateBench.gyro().plus(Rotation2d.fromDegrees(30)), 0, Rotation2d.ZERO);
    assertEquals(30, RobotState.getRobotPoseField().getRotation().getDegrees(), 0.5, "The field pose's heading comes from the gyro.");
    assertEquals(30, RobotState.getRobotPoseReef().getRotation().getDegrees(), 0.5, "So does the reef pose's.");
  }

  @Test
  @DisplayName("RobotState remembers where the robot was a moment ago")
  void remembers() {
    double before = Timer.getTimestamp();
    StateBench.loop(StateBench.gyro(), 0.5, Rotation2d.ZERO);
    StateBench.loop(StateBench.gyro(), 0.5, Rotation2d.ZERO);
    Optional<Pose2d> then = RobotState.getBufferedPose(before);
    Optional<Pose2d> now = RobotState.getBufferedPose(Timer.getTimestamp());
    assertTrue(then.isPresent() && now.isPresent(), "Camera pictures arrive late, so RobotState keeps the last poses: add each loop's pose to the buffer.");
    assertEquals(3, then.get().getX(), 0.05, "40 ms ago the robot was still at x = 3.");
    assertEquals(4, now.get().getX(), 0.05, "Now it's 1 m further on.");
  }
}
