package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;

@Tag("default-command")
@DisplayName("Drive with the controller")
class DefaultCommandTest extends DoomSpiralControlsTest {
  @Test
  @DisplayName("When nothing else is using the drive, the joystick drives it")
  void hasDefault() {
    assertNotNull(drive().getDefaultCommand(), "The drive needs a default command.");
  }

  @Test
  @DisplayName("Pushing the left stick forward drives the robot down the field")
  void forward() {
    Pose2d before = V1_DoomSpiralRobotState.getGlobalPose();
    driver.setLeftY(-1); // a controller's Y axis is negative when pushed forward
    driver.notifyNewData();
    loops(50);
    double moved = V1_DoomSpiralRobotState.getGlobalPose().getX() - before.getX();
    assertTrue(moved > 0.5, "With the stick held forward for a second, the robot moved " + moved + " m down the field.");
  }

  @Test
  @DisplayName("Pushing the left stick left drives the robot left")
  void left() {
    Pose2d before = V1_DoomSpiralRobotState.getGlobalPose();
    driver.setLeftX(-1);
    driver.notifyNewData();
    loops(50);
    double moved = V1_DoomSpiralRobotState.getGlobalPose().getY() - before.getY();
    assertTrue(moved > 0.5, "With the stick held left for a second, the robot moved " + moved + " m left. Check the sign.");
  }
}
