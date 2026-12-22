package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.VoltageUnit;

@Tag("bindings-operator-intake-manual")
@DisplayName("Operator: manual intake")
class BindingsOperatorIntakeManualTest extends TurnoverControlsTest {
  @Test
  @DisplayName("Holding D1 runs the intake rollers in; letting go hands them back")
  void rollers() {
    Intake intake = part("intake");
    key("d1", true);
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake), "D1 held: the operator takes over the rollers.");
    assertEquals(IntakeConstants.INTAKE_VOLTAGE, TurnoverIntakeLook.overrideVolts(intake), 1e-9, "Rollers in at the intake voltage.");
    key("d1", false);
    assertFalse(TurnoverIntakeLook.rollerOverridden(intake), "Letting go hands them back.");
  }

  @Test
  @DisplayName("E1/E2 nudge the roller speed up/down")
  void speed() {
    Intake intake = part("intake");
    Setpoint<VoltageUnit> s = Peek.field(intake, "overrideVoltageSetpoint");
    double before = s.getOffset().in(Volts);
    tap("e1");
    assertTrue(s.getOffset().in(Volts) > before, "E1 nudges the roller speed up.");
    tap("e2");
    assertEquals(before, s.getOffset().in(Volts), 1e-9, "E2 nudges it back down.");
  }

  @Test
  @DisplayName("Holding F1/F2 moves the linkage in/out slowly; letting go stops it")
  void linkage() {
    Intake intake = part("intake");
    key("f1", true);
    assertEquals(-IntakeConstants.LINKAGE_SLOW_VOLTAGE, TurnoverIntakeLook.linkageVolts(intake), 1e-9, "F1 held: linkage in slowly.");
    key("f1", false);
    assertEquals(0, TurnoverIntakeLook.linkageVolts(intake), 1e-9, "Letting go: linkage at 0 V.");
    key("f2", true);
    assertEquals(IntakeConstants.LINKAGE_SLOW_VOLTAGE, TurnoverIntakeLook.linkageVolts(intake), 1e-9, "F2 held: linkage out slowly.");
    key("f2", false);
  }

  @Test
  @DisplayName("Holding G1, G2 or G3 agitates")
  void agitate() {
    Intake intake = part("intake");
    for (String k : new String[] {"g1", "g2", "g3"}) {
      key(k, true);
      assertEquals(IntakeState.AGITATE, TurnoverIntakeLook.state(intake), k.toUpperCase() + " held: agitate.");
      key(k, false);
    }
  }

  @Test
  @DisplayName("B10 holds the fuel and runs the intake rollers (hold and intake)")
  void holdAndIntake() {
    Intake intake = part("intake");
    tap("b10");
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake), "B10: the intake rollers run on their own...");
    assertEquals(8, TurnoverIntakeLook.overrideVolts(intake), 1e-9, "...at 8 V.");
  }
}
