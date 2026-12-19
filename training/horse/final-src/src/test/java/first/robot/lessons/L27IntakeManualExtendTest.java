package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("27-intake-manual-extend")
@DisplayName("27 Intake: manual extend that remembers")
class L27IntakeManualExtendTest extends HorseLessonTest {
  private final HorseIntake h = new HorseIntake();

  @Test
  @DisplayName("Pulling the intake in to stow with the trigger keeps it stowed")
  void latches() {
    runToEnd(h.intake.setExtensionState(ExtensionState.MANUAL_EXTEND));
    h.trigger = 1; // pulled all the way: the stow end
    h.intake.periodic();
    assertEquals(ExtensionState.STOW, h.intake.getExtensionState(), "Once the trigger brings the intake in to stow, it should latch to STOW.");
  }

  @Test
  @DisplayName("Letting go after pulling it in to stow leaves it stowed")
  void releaseAfterStow() {
    runToEnd(h.intake.setExtensionState(ExtensionState.MANUAL_EXTEND));
    h.trigger = 1;
    h.intake.periodic();
    h.trigger = 0;
    runToEnd(h.intake.releaseManualExtend());
    h.intake.periodic();
    assertEquals(ExtensionState.STOW, h.intake.getExtensionState(), "Letting go of the trigger shouldn't send a stowed intake back out.");
  }

  @Test
  @DisplayName("Letting go partway sends the intake back out")
  void releasePartway() {
    runToEnd(h.intake.setExtensionState(ExtensionState.MANUAL_EXTEND));
    h.trigger = 0.5;
    h.intake.periodic();
    h.trigger = 0;
    runToEnd(h.intake.releaseManualExtend());
    assertEquals(ExtensionState.INTAKE, h.intake.getExtensionState(), "It never reached stow, so it goes back to intaking.");
  }
}
