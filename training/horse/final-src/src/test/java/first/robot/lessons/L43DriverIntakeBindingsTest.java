package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("43-driver-intake-bindings")
@DisplayName("43 Driver buttons: intake")
class L43DriverIntakeBindingsTest extends HorseControlsTest {
  @Test
  @DisplayName("Holding the left bumper collects fuel; letting go idles the rollers")
  void leftBumper() {
    hold(driver, () -> driver.setLeftBumperButton(true));
    assertEquals(ExtensionState.INTAKE, intake().getExtensionState(), "Collecting puts the intake out.");
    assertEquals(RollerState.INTAKE, intake().getRollerState(), "Collecting pulls fuel in.");
    hold(driver, () -> driver.setLeftBumperButton(false));
    assertEquals(RollerState.IDLE, intake().getRollerState(), "Letting go idles the rollers.");
  }

  @Test
  @DisplayName("Squeezing the right trigger hands the intake to the trigger; letting go takes it back")
  void rightTrigger() {
    hold(driver, () -> driver.setRightTriggerAxis(0.4));
    assertEquals(ExtensionState.MANUAL_EXTEND, intake().getExtensionState(), "Any squeeze should switch to manual extend.");
    hold(driver, () -> driver.setRightTriggerAxis(0));
    assertNotEquals(ExtensionState.MANUAL_EXTEND, intake().getExtensionState(), "Letting go should release manual extend.");
  }

  @Test
  @DisplayName("B stows the intake")
  void b() {
    runToEnd(intake().setExtensionState(ExtensionState.INTAKE)); // start with it out
    hold(driver, () -> driver.setBButton(true));
    assertEquals(ExtensionState.STOW, intake().getExtensionState(), "B brings the intake in.");
  }
}
