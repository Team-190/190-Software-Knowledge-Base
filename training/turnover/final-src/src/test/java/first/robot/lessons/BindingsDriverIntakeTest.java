package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import java.util.function.Consumer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-driver-intake")
@DisplayName("Driver: intake buttons")
class BindingsDriverIntakeTest extends TurnoverControlsTest {
  @Test
  @DisplayName("Holding A spits (rollers reversed); letting go stops")
  void spit() {
    Intake intake = part("intake");
    hold(driver, () -> driver.setFaceDownButton(true));
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake), "A held: the driver takes over the rollers.");
    assertEquals(-IntakeConstants.INTAKE_VOLTAGE, TurnoverIntakeLook.overrideVolts(intake), 1e-9, "Spitting: rollers backward at the intake voltage.");
    hold(driver, () -> driver.setFaceDownButton(false));
    assertFalse(TurnoverIntakeLook.rollerOverridden(intake), "Letting go hands the rollers back.");
  }

  private void slowIn(String name, Consumer<Boolean> press) {
    Intake intake = part("intake");
    hold(driver, () -> press.accept(true));
    assertEquals(-IntakeConstants.LINKAGE_SLOW_VOLTAGE, TurnoverIntakeLook.linkageVolts(intake), 1e-9, name + " held: move the linkage in slowly.");
    hold(driver, () -> press.accept(false));
    assertEquals(0, TurnoverIntakeLook.linkageVolts(intake), 1e-9, "Letting go of " + name + ": linkage at 0 V.");
  }

  @Test
  @DisplayName("Holding X moves the linkage in slowly")
  void x() {
    slowIn("X", driver::setFaceLeftButton);
  }

  @Test
  @DisplayName("Holding Y moves the linkage in slowly")
  void y() {
    slowIn("Y", driver::setFaceUpButton);
  }
}
