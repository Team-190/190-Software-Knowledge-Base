package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-operator-intake-position")
@DisplayName("Operator: intake position")
class BindingsOperatorIntakePositionTest extends TurnoverControlsTest {
  private static double offset(IntakeState s) {
    return IntakeConstants.INTAKE_STATES.get(s).getOffset().in(Degrees);
  }

  @Test
  @DisplayName("B1 stows the intake and hands the rollers back; C1 deploys it")
  void stowDeploy() {
    Intake intake = part("intake");
    Peek.set(intake, "overrideRoller", true);
    tap("c1");
    assertEquals(IntakeState.INTAKE, TurnoverIntakeLook.state(intake), "C1 deploys the intake.");
    assertFalse(TurnoverIntakeLook.rollerOverridden(intake), "C1 also hands the rollers back.");
    Peek.set(intake, "overrideRoller", true);
    tap("b1");
    assertEquals(IntakeState.STOW, TurnoverIntakeLook.state(intake), "B1 stows the intake.");
    assertFalse(TurnoverIntakeLook.rollerOverridden(intake), "B1 also hands the rollers back.");
  }

  @Test
  @DisplayName("B2/B3 nudge the stow position down/up; C2/C3 nudge the collect position")
  void nudges() {
    double stow = offset(IntakeState.STOW);
    tap("b3");
    assertTrue(offset(IntakeState.STOW) > stow, "B3 nudges the stow position up.");
    tap("b2");
    assertEquals(stow, offset(IntakeState.STOW), 1e-9, "B2 nudges it back down.");
    double collect = offset(IntakeState.INTAKE);
    tap("c2");
    assertTrue(offset(IntakeState.INTAKE) < collect, "C2 nudges the collect position down.");
    tap("c3");
    assertEquals(collect, offset(IntakeState.INTAKE), 1e-9, "C3 nudges it back up.");
  }
}
