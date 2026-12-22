package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("bindings-driver-shoot")
@DisplayName("Driver: shoot")
class BindingsDriverShootTest extends TurnoverControlsTest {
  @Test
  @DisplayName("Holding the right bumper in your zone scores; letting go holds")
  void score() {
    V2_TurnoverShooter shooter = part("shooter");
    V2_TurnoverRobotState.resetPose(new Pose2d(2, 4, Rotation2d.ZERO));
    loops(2);
    hold(driver, () -> driver.setRightBumperButton(true));
    assertEquals(ShooterGoal.SCORE, shooter.getShooterGoal(), "In your zone, the right bumper scores.");
    hold(driver, () -> driver.setRightBumperButton(false));
    assertEquals(ShooterGoal.STOW, shooter.getShooterGoal(), "Letting go holds the fuel (the shooter stows).");
  }

  @Test
  @DisplayName("Outside your zone, it feeds")
  void feed() {
    V2_TurnoverShooter shooter = part("shooter");
    V2_TurnoverRobotState.resetPose(new Pose2d(8, 2, Rotation2d.ZERO));
    loops(2);
    hold(driver, () -> driver.setRightBumperButton(true));
    assertEquals(ShooterGoal.FEED, shooter.getShooterGoal(), "Outside your zone, the right bumper feeds.");
  }
}
