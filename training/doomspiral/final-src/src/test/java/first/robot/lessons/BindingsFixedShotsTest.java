package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState.FixedShots;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import java.util.function.Consumer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.GamepadSim;

@Tag("bindings-fixed-shots")
@DisplayName("Driver: fixed shots on the paddles")
class BindingsFixedShotsTest extends DoomSpiralControlsTest {
  private static Consumer<Boolean> paddle(GamepadSim d, String name) {
    return switch (name) {
      case "top left" -> d::setBackButton;
      case "top right" -> d::setStartButton;
      case "bottom left" -> d::setLeftStickButton;
      default -> d::setRightStickButton;
    };
  }

  @ParameterizedTest(name = "{0} paddle: {1}")
  @CsvSource({"top left, LEFT_TRENCH", "top right, RIGHT_TRENCH", "bottom left, HUB", "bottom right, TOWER"})
  @DisplayName("Holding a paddle takes that fixed shot; letting go stops the shooter")
  void paddles(String name, FixedShots shot) {
    V1_DoomSpiralShooter shooter = part("shooter");
    // Face 90°: the two trench shots turn opposite ways from here (to 10° and to 170°).
    V1_DoomSpiralRobotState.resetPose(new Pose2d(3, 4, Rotation2d.fromDegrees(90)));
    loops(2);
    double before = V1_DoomSpiralRobotState.getHeading().getDegrees();
    hold(driver, () -> paddle(driver, name).accept(true));
    loops(20);
    assertEquals(HoodGoal.OVERRIDE, DoomLook.hoodGoal(shooter), name + " paddle: a fixed shot (the hood goal is OVERRIDE).");
    assertEquals(shot.getParameters().hoodAngle().getDegrees(), DoomLook.hoodGoalDeg(shooter), 1e-6, name + " paddle: the " + shot + " shot's hood angle.");
    assertEquals(shot.getParameters().flywheelSpeed().in(RadiansPerSecond), DoomLook.flywheelGoal(shooter), 1e-6, name + " paddle: the " + shot + " shot's flywheel speed.");
    double turned = V1_DoomSpiralRobotState.getHeading().getDegrees() - before;
    if (shot == FixedShots.LEFT_TRENCH) assertTrue(turned < -2, "Top left is the left trench shot: from 90° the robot should turn right toward 10°.");
    if (shot == FixedShots.RIGHT_TRENCH) assertTrue(turned > 2, "Top right is the right trench shot: from 90° the robot should turn left toward 170°.");
    hold(driver, () -> paddle(driver, name).accept(false));
    assertEquals(HoodGoal.STOW, DoomLook.hoodGoal(shooter), "Letting go stops the shooter (hood to STOW).");
  }
}
