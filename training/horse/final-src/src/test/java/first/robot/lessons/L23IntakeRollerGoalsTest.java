package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Volts;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.measure.Voltage;

@Tag("23-intake-roller-goals")
@DisplayName("23 Intake: drive the rollers")
class L23IntakeRollerGoalsTest extends HorseLessonTest {
  private static void sent(Voltage expected, Fakes.Roller motor, String which) {
    assertNotNull(motor.volts, "The " + which + " got no voltage.");
    assertEquals(expected.in(Volts), motor.volts.in(Volts), 0.01, "The " + which + " got the wrong voltage for this state.");
  }

  private static HorseIntake in(RollerState state) {
    HorseIntake h = new HorseIntake();
    runToEnd(h.intake.setRollerState(state));
    h.intake.periodic();
    return h;
  }

  @Test
  @DisplayName("INTAKE runs both intake roller motors and the kicker inward")
  void intake() {
    HorseIntake h = in(RollerState.INTAKE);
    sent(V3_HorseIntakeConstants.INTAKE_IN_ROLLER_VOLTAGE, h.left, "left intake roller motor");
    sent(V3_HorseIntakeConstants.INTAKE_IN_ROLLER_VOLTAGE, h.right, "right intake roller motor");
    sent(V3_HorseIntakeConstants.KICKER_IN_ROLLER_VOLTAGE, h.kicker, "kicker");
  }

  @Test
  @DisplayName("EXTAKE runs the rollers outward")
  void extake() {
    HorseIntake h = in(RollerState.EXTAKE);
    sent(V3_HorseIntakeConstants.INTAKE_OUT_ROLLER_VOLTAGE, h.left, "left intake roller motor");
    sent(V3_HorseIntakeConstants.INTAKE_OUT_ROLLER_VOLTAGE, h.right, "right intake roller motor");
    sent(V3_HorseIntakeConstants.KICKER_OUT_ROLLER_VOLTAGE, h.kicker, "kicker");
  }

  @Test
  @DisplayName("Changing the state changes the voltage on the next loop")
  void follows() {
    HorseIntake h = in(RollerState.INTAKE);
    runToEnd(h.intake.setRollerState(RollerState.STOP));
    h.intake.periodic();
    sent(Volts.of(0), h.left, "left intake roller motor");
    sent(Volts.of(0), h.kicker, "kicker");
  }
}
