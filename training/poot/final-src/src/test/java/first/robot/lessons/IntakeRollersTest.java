package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants.IntakeRollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("poot-intake-rollers")
@DisplayName("Intake rollers")
class IntakeRollersTest extends PootLessonTest {
  private static IntakeBench running(IntakeRollerState goal, boolean locked) {
    IntakeBench b = new IntakeBench();
    b.intake.setRollerGoal(goal);
    b.left = locked;
    b.right = locked;
    b.loop();
    b.loop();
    return b;
  }

  private static void runs(IntakeBench b, IntakeRollerState state, String why) {
    assertEquals(state.getInnerVoltage(), b.inner.volts, 1e-6, "Inner roller: " + why);
    assertEquals(state.getOuterVoltage(), b.outer.volts, 1e-6, "Outer roller: " + why);
  }

  @Test
  @DisplayName("With no coral, the rollers run at the goal's voltages")
  void goal() {
    runs(running(IntakeRollerState.CORAL_INTAKE, false), IntakeRollerState.CORAL_INTAKE, "intaking with nothing in yet, use the goal's voltages.");
    runs(running(IntakeRollerState.ALGAE_INTAKE, false), IntakeRollerState.ALGAE_INTAKE, "the inner and outer rollers each have their own voltage.");
  }

  @Test
  @DisplayName("Once coral is locked in, intaking stops")
  void stopsWhenLocked() {
    runs(running(IntakeRollerState.CORAL_INTAKE, true), IntakeRollerState.STOP, "coral is locked in, so stop pulling.");
  }

  @Test
  @DisplayName("Scoring and outtaking still run with coral locked in")
  void scoresWhenLocked() {
    runs(running(IntakeRollerState.SCORE_CORAL, true), IntakeRollerState.SCORE_CORAL, "scoring is how locked coral leaves.");
    runs(running(IntakeRollerState.OUTTAKE, true), IntakeRollerState.OUTTAKE, "outtaking has to work with coral in, too.");
  }
}
