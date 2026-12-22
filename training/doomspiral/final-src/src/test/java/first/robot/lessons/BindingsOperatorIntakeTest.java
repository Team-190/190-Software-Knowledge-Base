package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Degrees;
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

@Tag("bindings-operator-intake")
@DisplayName("Operator: the intake")
class BindingsOperatorIntakeTest extends DoomSpiralControlsTest {
  private static double offset(IntakeState s) {
    return IntakeConstants.INTAKE_STATES.get(s).getOffset().in(Degrees);
  }

  private Intake intake() {
    return part("intake");
  }

  @Test
  @DisplayName("B1 / left trigger stow and hand the rollers back; C1 / right trigger deploy and hand them back")
  void stowDeploy() {
    Peek.set(intake(), "overrideRoller", true);
    tap("c1");
    assertEquals(IntakeState.INTAKE, DoomLook.state(intake()), "C1 deploys the intake.");
    assertFalse(DoomLook.rollerOverridden(intake()), "C1 also hands the rollers back.");
    Peek.set(intake(), "overrideRoller", true);
    tap("b1");
    assertEquals(IntakeState.STOW, DoomLook.state(intake()), "B1 stows the intake.");
    assertFalse(DoomLook.rollerOverridden(intake()), "B1 also hands the rollers back.");
    hold(operator, () -> operator.setRightTrigger(1));
    hold(operator, () -> operator.setRightTrigger(0));
    assertEquals(IntakeState.INTAKE, DoomLook.state(intake()), "The operator's right trigger deploys the intake.");
    hold(operator, () -> operator.setLeftTrigger(1));
    hold(operator, () -> operator.setLeftTrigger(0));
    assertEquals(IntakeState.STOW, DoomLook.state(intake()), "The operator's left trigger stows it.");
  }

  @Test
  @DisplayName("B2/B3 nudge the stow position up/down; C2/C3 nudge the collect position up/down")
  void nudges() {
    double stow = offset(IntakeState.STOW);
    tap("b2");
    assertTrue(offset(IntakeState.STOW) > stow, "B2 nudges the stow position up.");
    tap("b3");
    assertEquals(stow, offset(IntakeState.STOW), 1e-9, "B3 nudges it back down.");
    double collect = offset(IntakeState.INTAKE);
    tap("c2");
    assertTrue(offset(IntakeState.INTAKE) > collect, "C2 nudges the collect position up.");
    tap("c3");
    assertEquals(collect, offset(IntakeState.INTAKE), 1e-9, "C3 nudges it back down.");
  }

  @Test
  @DisplayName("D1 / left bumper run the rollers in, D2 / right bumper out, while held")
  void rollers() {
    key("d1", true);
    assertTrue(DoomLook.rollerOverridden(intake()), "D1 held: the operator takes over the rollers.");
    assertEquals(IntakeConstants.INTAKE_VOLTAGE, DoomLook.overrideVolts(intake()), 1e-9, "D1: rollers in at the intake voltage.");
    key("d1", false);
    assertFalse(DoomLook.rollerOverridden(intake()), "Letting go of D1 hands them back.");
    key("d2", true);
    assertEquals(IntakeConstants.EXTAKE_VOLTAGE, DoomLook.overrideVolts(intake()), 1e-9, "D2: rollers out at the extake voltage.");
    key("d2", false);
    assertFalse(DoomLook.rollerOverridden(intake()), "Letting go of D2 hands them back.");
    hold(operator, () -> operator.setLeftBumperButton(true));
    assertEquals(IntakeConstants.INTAKE_VOLTAGE, DoomLook.overrideVolts(intake()), 1e-9, "Left bumper: rollers in.");
    hold(operator, () -> operator.setLeftBumperButton(false));
    assertFalse(DoomLook.rollerOverridden(intake()), "Letting go of the left bumper hands them back.");
    hold(operator, () -> operator.setRightBumperButton(true));
    assertEquals(IntakeConstants.EXTAKE_VOLTAGE, DoomLook.overrideVolts(intake()), 1e-9, "Right bumper: rollers out.");
    hold(operator, () -> operator.setRightBumperButton(false));
    assertFalse(DoomLook.rollerOverridden(intake()), "Letting go of the right bumper hands them back.");
  }

  @Test
  @DisplayName("E1/E2 nudge the roller speed up/down")
  void speed() {
    Setpoint<VoltageUnit> s = Peek.field(intake(), "overrideVoltageSetpoint");
    double before = s.getOffset().in(Volts);
    tap("e1");
    assertTrue(s.getOffset().in(Volts) > before, "E1 nudges the roller speed up.");
    tap("e2");
    assertEquals(before, s.getOffset().in(Volts), 1e-9, "E2 nudges it back down.");
  }

  @Test
  @DisplayName("F1 / left stick move the linkage in slowly, F2 / right stick out, while held")
  void linkage() {
    double slow = IntakeConstants.LINKAGE_SLOW_VOLTAGE;
    key("f1", true);
    assertEquals(-slow, DoomLook.linkageVolts(intake()), 1e-9, "F1 held: linkage in slowly.");
    key("f1", false);
    assertEquals(0, DoomLook.linkageVolts(intake()), 1e-9, "Letting go: linkage at 0 V.");
    key("f2", true);
    assertEquals(slow, DoomLook.linkageVolts(intake()), 1e-9, "F2 held: linkage out slowly.");
    key("f2", false);
    assertEquals(0, DoomLook.linkageVolts(intake()), 1e-9, "Letting go: linkage at 0 V.");
    hold(operator, () -> operator.setLeftStickButton(true));
    assertEquals(-slow, DoomLook.linkageVolts(intake()), 1e-9, "Left stick held: linkage in slowly.");
    hold(operator, () -> operator.setLeftStickButton(false));
    hold(operator, () -> operator.setRightStickButton(true));
    assertEquals(slow, DoomLook.linkageVolts(intake()), 1e-9, "Right stick held: linkage out slowly.");
    hold(operator, () -> operator.setRightStickButton(false));
    assertEquals(0, DoomLook.linkageVolts(intake()), 1e-9, "Letting go: linkage at 0 V.");
  }

  @Test
  @DisplayName("Holding G1, G2 or G3 agitates")
  void agitate() {
    for (String k : new String[] {"g1", "g2", "g3"}) {
      key(k, true);
      assertEquals(IntakeState.AGITATE, DoomLook.state(intake()), k.toUpperCase() + " held: agitate.");
      key(k, false);
    }
  }
}
