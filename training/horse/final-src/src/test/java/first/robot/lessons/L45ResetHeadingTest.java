package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.V3_HorseRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.driverstation.POVDirection;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("45-reset-heading")
@DisplayName("45 Driver buttons: reset heading")
class L45ResetHeadingTest extends HorseControlsTest {
  @Test
  @DisplayName("D-pad down makes wherever the robot faces count as straight down the field")
  void resets() {
    V3_HorseRobotState.resetPose(new Pose2d(3, 4, Rotation2d.fromDegrees(70)));
    loops(1);
    hold(driver, () -> driver.setPOV(POVDirection.DOWN));
    assertEquals(0, V3_HorseRobotState.getHeading().getDegrees(), 2, "After a reset, the robot's heading should be 0° (down the field, on blue).");
  }

  @Test
  @DisplayName("Resetting the heading doesn't move the robot")
  void keepsPosition() {
    V3_HorseRobotState.resetPose(new Pose2d(3, 4, Rotation2d.fromDegrees(70)));
    loops(1);
    Pose2d before = V3_HorseRobotState.getGlobalPose();
    hold(driver, () -> driver.setPOV(POVDirection.DOWN));
    assertEquals(before.getX(), V3_HorseRobotState.getGlobalPose().getX(), 0.1, "Only the heading changes. The robot is still where it was.");
    assertEquals(0, V3_HorseRobotState.getHeading().getDegrees(), 2, "And the heading is 0°.");
  }
}
