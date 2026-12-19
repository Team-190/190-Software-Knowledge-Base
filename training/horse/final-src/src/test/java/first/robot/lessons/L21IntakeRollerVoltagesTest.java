package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.VoltageUnit;
import org.wpilib.units.measure.Voltage;

@Tag("21-intake-roller-voltages")
@DisplayName("21 Intake: roller voltages for each state")
class L21IntakeRollerVoltagesTest extends HorseLessonTest {
  private static void check(Map<RollerState, Setpoint<VoltageUnit>> map, RollerState state, Voltage expected, String roller) {
    Setpoint<VoltageUnit> s = map.get(state);
    assertNotNull(s, "The " + roller + " map has no voltage for " + state + ". Every state needs one.");
    assertEquals(expected.in(Volts), s.getSetpoint().in(Volts), 0.01, roller + " " + state + " has the wrong voltage.");
  }

  @Test
  @DisplayName("The intake roller has a voltage for every state")
  void intakeRoller() {
    Map<RollerState, Setpoint<VoltageUnit>> m = V3_HorseIntakeConstants.INTAKE_ROLLER_STATES;
    check(m, RollerState.INTAKE, V3_HorseIntakeConstants.INTAKE_IN_ROLLER_VOLTAGE, "Intake roller");
    check(m, RollerState.EXTAKE, V3_HorseIntakeConstants.INTAKE_OUT_ROLLER_VOLTAGE, "Intake roller");
    check(m, RollerState.IDLE, V3_HorseIntakeConstants.IDLE_ROLLER_VOLTAGE, "Intake roller");
    check(m, RollerState.STOP, Volts.of(0), "Intake roller");
  }

  @Test
  @DisplayName("The kicker has a voltage for every state")
  void kicker() {
    Map<RollerState, Setpoint<VoltageUnit>> m = V3_HorseIntakeConstants.KICKER_ROLLER_STATES;
    check(m, RollerState.INTAKE, V3_HorseIntakeConstants.KICKER_IN_ROLLER_VOLTAGE, "Kicker");
    check(m, RollerState.EXTAKE, V3_HorseIntakeConstants.KICKER_OUT_ROLLER_VOLTAGE, "Kicker");
    check(m, RollerState.IDLE, V3_HorseIntakeConstants.IDLE_ROLLER_VOLTAGE, "Kicker");
    check(m, RollerState.STOP, Volts.of(0), "Kicker");
  }

  @Test
  @DisplayName("Every roller state has a voltage, for both rollers")
  void complete() {
    assertEquals(RollerState.values().length, V3_HorseIntakeConstants.INTAKE_ROLLER_STATES.size(), "Every RollerState needs an intake roller setpoint.");
    assertEquals(RollerState.values().length, V3_HorseIntakeConstants.KICKER_ROLLER_STATES.size(), "Every RollerState needs a kicker setpoint.");
  }

}
