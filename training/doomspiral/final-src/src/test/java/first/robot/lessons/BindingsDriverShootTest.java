package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-driver-shoot")
@DisplayName("Driver: shooting")
class BindingsDriverShootTest extends DoomSpiralControlsTest {
  @Test
  @DisplayName("Holding the right trigger scores; letting go stops the shooter")
  void score() {
    V1_DoomSpiralShooter shooter = part("shooter");
    hold(driver, () -> driver.setRightTriggerAxis(1));
    assertEquals(HoodGoal.SCORE, DoomLook.hoodGoal(shooter), "Right trigger held: score (hood goal SCORE).");
    hold(driver, () -> driver.setRightTriggerAxis(0));
    assertEquals(HoodGoal.STOW, DoomLook.hoodGoal(shooter), "Letting go stops the shooter (hood to STOW).");
  }

  @Test
  @DisplayName("Holding B feeds; letting go stops the shooter")
  void feed() {
    V1_DoomSpiralShooter shooter = part("shooter");
    hold(driver, () -> driver.setFaceRightButton(true));
    assertEquals(HoodGoal.FEED, DoomLook.hoodGoal(shooter), "B held: feed (hood goal FEED).");
    hold(driver, () -> driver.setFaceRightButton(false));
    assertEquals(HoodGoal.STOW, DoomLook.hoodGoal(shooter), "Letting go stops the shooter (hood to STOW).");
  }
}
