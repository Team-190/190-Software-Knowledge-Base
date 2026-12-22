package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState.FixedShots;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import java.util.function.Consumer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.simulation.GamepadSim;

@Tag("bindings-fixed-shots")
@DisplayName("Driver: fixed shots")
class BindingsFixedShotsTest extends TurnoverControlsTest {
  private void check(String button, Consumer<Boolean> press, FixedShots shot) {
    V2_TurnoverShooter shooter = part("shooter");
    hold(driver, () -> press.accept(true));
    assertEquals(ShooterGoal.FIXED_SHOTS, shooter.getShooterGoal(), button + " held: a fixed shot.");
    assertEquals(shot.getParameters(), Peek.field(shooter, "fixedShotParameters"), button + " is the " + shot + " shot.");
    hold(driver, () -> press.accept(false));
    assertEquals(ShooterGoal.STOW, shooter.getShooterGoal(), "Letting go of " + button + " holds.");
  }

  @Test
  @DisplayName("The paddles and B pick the five fixed shots, while held")
  void shots() {
    GamepadSim d = driver;
    // The Elite controller's paddles show up as back, start and the stick buttons.
    check("the top left paddle", d::setBackButton, FixedShots.LEFT_TRENCH);
    check("the top right paddle", d::setStartButton, FixedShots.RIGHT_TRENCH);
    check("the bottom left paddle", d::setLeftStickButton, FixedShots.LEFT_CORNER);
    check("the bottom right paddle", d::setRightStickButton, FixedShots.RIGHT_CORNER);
    check("B", d::setFaceRightButton, FixedShots.TOWER);
  }
}
