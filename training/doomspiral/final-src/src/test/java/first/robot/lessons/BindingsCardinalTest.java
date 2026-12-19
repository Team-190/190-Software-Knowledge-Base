package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.commands.shared.DriveCommands;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("bindings-cardinal")
@DisplayName("Snap to a side of the field")
class BindingsCardinalTest extends DoomSpiralControlsTest {
  private double snapFacing(double degrees) {
    DriveCommands.setLastCardinalDirection(1.0); // nothing near a multiple of 90°
    V1_DoomSpiralRobotState.resetPose(new Pose2d(3, 4, Rotation2d.fromDegrees(degrees)));
    loops(1);
    hold(driver, () -> driver.setLeftTriggerAxis(1));
    double radians = Peek.staticField(DriveCommands.class, "lastCardinalDirection");
    return Math.toDegrees(radians);
  }

  @Test
  @DisplayName("Facing 80°, the left trigger picks 90°")
  void nearestQuarter() {
    assertEquals(90, snapFacing(80), 0.5, "Pull the left trigger: the nearest multiple of 90° to the heading.");
  }

  @Test
  @DisplayName("Facing -100°, the left trigger picks -90°")
  void negative() {
    assertEquals(-90, snapFacing(-100), 0.5, "Negative headings round to the nearest multiple of 90° too.");
  }

  @Test
  @DisplayName("Facing 10°, the left trigger picks 0°")
  void zero() {
    assertEquals(0, snapFacing(10), 0.5, "Close to straight down the field is 0°.");
  }
}
