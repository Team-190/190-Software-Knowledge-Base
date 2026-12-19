package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Meters;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("24-intake-extension-states")
@DisplayName("24 Intake: move the extensions")
class L24IntakeExtensionStatesTest extends HorseLessonTest {
  private static double goal(Fakes.Extension e, String side) {
    assertNotNull(e.goal, "The " + side + " extension was never given a position.");
    return e.goal.in(Meters);
  }

  private static HorseIntake in(ExtensionState state, double trigger) {
    HorseIntake h = new HorseIntake();
    h.trigger = trigger;
    runToEnd(h.intake.setExtensionState(state));
    h.intake.periodic();
    return h;
  }

  @Test
  @DisplayName("INTAKE moves both extensions out")
  void out() {
    HorseIntake h = in(ExtensionState.INTAKE, 0);
    assertEquals(V3_HorseIntakeConstants.EXTENSION_INTAKE_POSITION, goal(h.leftExtension, "left"), 0.005, "INTAKE should send the left extension to its INTAKE position.");
    assertEquals(V3_HorseIntakeConstants.EXTENSION_INTAKE_POSITION, goal(h.rightExtension, "right"), 0.005, "Both sides move together.");
  }

  @Test
  @DisplayName("STOW brings both extensions back in")
  void stow() {
    HorseIntake h = in(ExtensionState.INTAKE, 0);
    runToEnd(h.intake.setExtensionState(ExtensionState.STOW));
    h.intake.periodic();
    assertEquals(V3_HorseIntakeConstants.EXTENSION_STOW_POSITION, goal(h.leftExtension, "left"), 0.005, "STOW should bring the left extension in.");
    assertEquals(V3_HorseIntakeConstants.EXTENSION_STOW_POSITION, goal(h.rightExtension, "right"), 0.005, "Both sides move together.");
  }

  @Test
  @DisplayName("In manual, the extensions follow the driver's trigger")
  void manual() {
    double stow = V3_HorseIntakeConstants.EXTENSION_STOW_POSITION;
    double out = V3_HorseIntakeConstants.EXTENSION_INTAKE_POSITION;
    assertEquals(out, goal(in(ExtensionState.MANUAL_EXTEND, 0).leftExtension, "left"), 0.005, "With the trigger let go, manual sits all the way out.");
    assertEquals(stow, goal(in(ExtensionState.MANUAL_EXTEND, 1).rightExtension, "right"), 0.005, "With the trigger pulled all the way, manual pulls in to stow.");
    double half = goal(in(ExtensionState.MANUAL_EXTEND, 0.5).leftExtension, "left");
    assertTrue(half > Math.min(stow, out) + 0.01 && half < Math.max(stow, out) - 0.01, "Half a pull should land somewhere in between. It was " + half + " m.");
  }
}
