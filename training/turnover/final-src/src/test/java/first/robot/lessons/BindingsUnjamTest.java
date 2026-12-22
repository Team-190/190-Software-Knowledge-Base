package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.VoltageUnit;

@Tag("bindings-unjam")
@DisplayName("Unjam")
class BindingsUnjamTest extends TurnoverControlsTest {
  static double floorVolts(V2_TurnoverClopper clopper) {
    GenericRoller floor = Peek.field(clopper, "rollerFloor");
    return floor.getVoltageGoal().getNewSetpoint().in(Volts);
  }

  private void unjams(Runnable press, Runnable release, String name) {
    Intake intake = part("intake");
    V2_TurnoverClopper clopper = part("clopper");
    press.run();
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake), name + " held: take over the intake rollers.");
    assertEquals(-IntakeConstants.INTAKE_VOLTAGE, TurnoverIntakeLook.overrideVolts(intake), 1e-9, "Reverse the intake rollers.");
    assertTrue(Peek.<Boolean>field(clopper, "overrideRollerFloor"), "And override the roller floor...");
    assertEquals(-V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts), floorVolts(clopper), 1e-9, "...backward, at the feed voltage.");
    release.run();
    assertFalse(TurnoverIntakeLook.rollerOverridden(intake), "Letting go hands the intake rollers back.");
    assertFalse(Peek.<Boolean>field(clopper, "overrideRollerFloor"), "Letting go ends the floor override.");
    Setpoint<VoltageUnit> normal = Peek.field(clopper, "rollerFloorSetpoint");
    assertEquals(0, normal.getSetpoint().in(Volts), 1e-9, "And stops the roller floor.");
  }

  @Test
  @DisplayName("Holding X-keys D2 runs the intake rollers and roller floor backward; letting go stops them")
  void xkeysD2() {
    unjams(() -> key("d2", true), () -> key("d2", false), "D2");
  }

  @Test
  @DisplayName("The driver's Y does the same")
  void driverY() {
    unjams(() -> hold(driver, () -> driver.setFaceUpButton(true)), () -> hold(driver, () -> driver.setFaceUpButton(false)), "Y");
  }
}
