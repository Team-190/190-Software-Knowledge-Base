package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("25-intake-commands")
@DisplayName("25 Intake: commands")
class L25IntakeCommandsTest extends HorseLessonTest {
  private final HorseIntake h = new HorseIntake();

  @Test
  @DisplayName("intakeRollers() starts the rollers pulling fuel in")
  void intakeRollers() {
    assertTrue(runToEnd(h.intake.intakeRollers(), 1), "It should finish right away.");
    assertEquals(RollerState.INTAKE, h.intake.getRollerState());
  }

  @Test
  @DisplayName("stopRollers() stops the rollers")
  void stopRollers() {
    runToEnd(h.intake.intakeRollers());
    assertTrue(runToEnd(h.intake.stopRollers(), 1), "It should finish right away.");
    assertEquals(RollerState.STOP, h.intake.getRollerState());
  }

  @Test
  @DisplayName("extend() sends the intake out")
  void extend() {
    assertTrue(runToEnd(h.intake.extend(), 1), "It should finish right away.");
    assertEquals(ExtensionState.INTAKE, h.intake.getExtensionState());
  }

  @Test
  @DisplayName("retract() brings the intake in")
  void retract() {
    runToEnd(h.intake.extend());
    assertTrue(runToEnd(h.intake.retract(), 1), "It should finish right away.");
    assertEquals(ExtensionState.STOW, h.intake.getExtensionState());
  }
}
