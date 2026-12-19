package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Meters;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.DistanceUnit;

@Tag("22-intake-extension-positions")
@DisplayName("22 Intake: extension positions")
class L22IntakeExtensionPositionsTest extends HorseLessonTest {
  private static void check(Map<ExtensionState, Setpoint<DistanceUnit>> map, String side) {
    Setpoint<DistanceUnit> stow = map.get(ExtensionState.STOW);
    Setpoint<DistanceUnit> out = map.get(ExtensionState.INTAKE);
    assertNotNull(stow, "The " + side + " extension has no STOW position.");
    assertNotNull(out, "The " + side + " extension has no INTAKE position.");
    assertEquals(V3_HorseIntakeConstants.EXTENSION_STOW_POSITION, stow.getSetpoint().in(Meters), 1e-6, side + " STOW is at the wrong spot.");
    assertEquals(V3_HorseIntakeConstants.EXTENSION_INTAKE_POSITION, out.getSetpoint().in(Meters), 1e-6, side + " INTAKE is at the wrong spot.");
  }

  @Test
  @DisplayName("The left extension knows where stowed and out are")
  void left() {
    check(V3_HorseIntakeConstants.LEFT_EXTENSION_STATES, "left");
  }

  @Test
  @DisplayName("The right extension knows where stowed and out are")
  void right() {
    check(V3_HorseIntakeConstants.RIGHT_EXTENSION_STATES, "right");
  }
}
