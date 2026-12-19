package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("47-operator-intake-bindings")
@DisplayName("47 Operator buttons: intake")
class L47OperatorIntakeBindingsTest extends HorseControlsTest {
  @Test
  @DisplayName("Holding the operator's right bumper collects; letting go idles the rollers")
  void rightBumper() {
    hold(operator, () -> operator.setRightBumperButton(true));
    assertEquals(ExtensionState.INTAKE, intake().getExtensionState(), "Collecting puts the intake out.");
    assertEquals(RollerState.INTAKE, intake().getRollerState(), "Collecting pulls fuel in.");
    hold(operator, () -> operator.setRightBumperButton(false));
    assertEquals(RollerState.IDLE, intake().getRollerState(), "Letting go idles the rollers.");
  }

  @Test
  @DisplayName("The operator's left bumper stows the intake")
  void leftBumper() {
    runToEnd(intake().setExtensionState(ExtensionState.INTAKE)); // start with it out
    hold(operator, () -> operator.setLeftBumperButton(true));
    assertEquals(ExtensionState.STOW, intake().getExtensionState(), "The left bumper brings the intake in.");
  }

  @Test
  @DisplayName("The operator's left trigger runs the rollers in while held")
  void leftTrigger() {
    hold(operator, () -> operator.setLeftTriggerAxis(1));
    assertEquals(RollerState.INTAKE, intake().getRollerState(), "Held: rollers in.");
    hold(operator, () -> operator.setLeftTriggerAxis(0));
    assertEquals(RollerState.IDLE, intake().getRollerState(), "Let go: rollers idle.");
  }

  @Test
  @DisplayName("The operator's right trigger runs the rollers out while held")
  void rightTrigger() {
    hold(operator, () -> operator.setRightTriggerAxis(1));
    assertEquals(RollerState.EXTAKE, intake().getRollerState(), "Held: rollers out.");
    hold(operator, () -> operator.setRightTriggerAxis(0));
    assertEquals(RollerState.IDLE, intake().getRollerState(), "Let go: rollers idle.");
  }
}
