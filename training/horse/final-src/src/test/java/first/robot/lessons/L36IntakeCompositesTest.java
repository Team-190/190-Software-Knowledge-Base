package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("36-intake-composites")
@DisplayName("36 Commands that use two things at once")
class L36IntakeCompositesTest extends HorseLessonTest {
  private final HorseIntake h = new HorseIntake();

  private void ends(ExtensionState extension, RollerState rollers) {
    assertEquals(extension, h.intake.getExtensionState(), "The extension ended up in the wrong state.");
    assertEquals(rollers, h.intake.getRollerState(), "The rollers ended up in the wrong state.");
  }

  @Test
  @DisplayName("deployIntake() puts the intake out with the rollers idling")
  void deploy() {
    assertTrue(runToEnd(V3_HorseCompositeCommands.deployIntake(h.intake), 1), "Both halves are instant, so together they finish at once.");
    ends(ExtensionState.INTAKE, RollerState.IDLE);
  }

  @Test
  @DisplayName("intakeCollect() puts the intake out and pulls fuel in")
  void collect() {
    assertTrue(runToEnd(V3_HorseCompositeCommands.intakeCollect(h.intake), 1), "It should finish at once.");
    ends(ExtensionState.INTAKE, RollerState.INTAKE);
  }

  @Test
  @DisplayName("intakeStow() brings the intake in with the rollers idling")
  void stow() {
    runToEnd(V3_HorseCompositeCommands.intakeCollect(h.intake));
    assertTrue(runToEnd(V3_HorseCompositeCommands.intakeStow(h.intake), 1), "It should finish at once.");
    ends(ExtensionState.STOW, RollerState.IDLE);
  }
}
