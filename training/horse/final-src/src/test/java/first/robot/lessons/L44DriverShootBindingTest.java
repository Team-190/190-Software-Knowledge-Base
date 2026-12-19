package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("44-driver-shoot-binding")
@DisplayName("44 Driver buttons: shoot")
class L44DriverShootBindingTest extends HorseControlsTest {
  @Test
  @DisplayName("Holding the right bumper gets ready to score or feed")
  void hold() {
    hold(driver, () -> driver.setRightBumperButton(true));
    ShooterGoal goal = shooterGoal();
    assertTrue(goal == ShooterGoal.SCORE || goal == ShooterGoal.FEED, "While held, the shooter should be scoring or feeding. It was " + goal + ".");
  }

  @Test
  @DisplayName("Letting go of the right bumper stops the shooter and the floor")
  void release() {
    hold(driver, () -> driver.setRightBumperButton(true));
    hold(driver, () -> driver.setRightBumperButton(false));
    assertEquals(ShooterGoal.STOP, shooterGoal(), "Letting go stops the shooter.");
    assertEquals(RollerFloorState.STOP, rollerFloor().getRollerFloorGoal(), "And the floor, so fuel doesn't jam.");
  }
}
