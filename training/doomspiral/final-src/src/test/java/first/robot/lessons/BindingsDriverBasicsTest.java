package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("bindings-driver-basics")
@DisplayName("Driver basics")
class BindingsDriverBasicsTest extends DoomSpiralControlsTest {
  @Test
  @DisplayName("D-pad down makes wherever the robot faces count as straight down the field")
  void resets() {
    V1_DoomSpiralRobotState.resetPose(new Pose2d(3, 4, Rotation2d.fromDegrees(70)));
    loops(1);
    hold(driver, () -> driver.setDpadDownButton(true));
    assertEquals(0, V1_DoomSpiralRobotState.getHeading().getDegrees(), 2, "After a reset, the robot's heading should be 0° (down the field, on blue).");
    assertEquals(3, V1_DoomSpiralRobotState.getGlobalPose().getX(), 0.1, "Only the heading changes. The robot is still where it was.");
  }

  @Test
  @DisplayName("D-pad up turns the wheels into an X, so the robot is hard to push")
  void xLock() {
    hold(driver, () -> driver.setDpadUpButton(true));
    loops(25);
    Translation2d[] corners = V1_DoomSpiralConstants.DRIVE_CONSTANTS.driveConfig.getModuleTranslations();
    for (int i = 0; i < 4; i++) {
      double want = corners[i].getAngle().orElseThrow().getDegrees();
      double have = drive().getModulePositions()[i].angle.getDegrees();
      double off = Math.abs(Rotation2d.fromDegrees(have - want).getDegrees());
      off = Math.min(off, 180 - off); // a wheel pointing backwards is the same line
      assertEquals(0, off, 5, "Wheel " + i + " should point at the robot's center (an X).");
    }
  }
}
