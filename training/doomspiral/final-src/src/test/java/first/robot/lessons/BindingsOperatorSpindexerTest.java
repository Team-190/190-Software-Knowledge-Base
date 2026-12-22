package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-operator-spindexer")
@DisplayName("Operator: the spindexer")
class BindingsOperatorSpindexerTest extends DoomSpiralControlsTest {
  private static V1_DoomSpiralSpindexer spindexer() {
    return part("spindexer");
  }

  private static double volts() {
    return DoomLook.spindexerGoal(spindexer()).getSetpoint().in(Volts);
  }

  @Test
  @DisplayName("Holding B4 runs the spindexer slowly forward, B5 (or View) backward; letting go stops it")
  void slow() {
    double slow = V1_DoomSpiralSpindexerConstants.SPINDEXER_SLOW_VOLTAGE;
    key("b4", true);
    assertEquals(slow, volts(), 1e-9, "B4 held: the spindexer slowly forward.");
    key("b4", false);
    assertEquals(0, volts(), 1e-9, "Letting go: 0 V.");
    key("b5", true);
    assertEquals(-slow, volts(), 1e-9, "B5 held: slowly backward.");
    key("b5", false);
    assertEquals(0, volts(), 1e-9, "Letting go: 0 V.");
    hold(operator, () -> operator.setViewButton(true));
    assertEquals(-slow, volts(), 1e-9, "The operator's View button held: slowly backward.");
    hold(operator, () -> operator.setViewButton(false));
    assertEquals(0, volts(), 1e-9, "Letting go: 0 V.");
  }

  @Test
  @DisplayName("B6/B7 nudge the spindexer's voltage; C6/C7 the feeder's")
  void nudges() {
    double s = DoomLook.spindexerGoal(spindexer()).getOffset().in(Volts);
    tap("b6");
    assertTrue(DoomLook.spindexerGoal(spindexer()).getOffset().in(Volts) > s, "B6 nudges the spindexer voltage up.");
    tap("b7");
    assertEquals(s, DoomLook.spindexerGoal(spindexer()).getOffset().in(Volts), 1e-9, "B7 nudges it back down.");
    double f = DoomLook.feeder(spindexer()).getVoltageGoal().getOffset().in(Volts);
    tap("c6");
    assertTrue(DoomLook.feeder(spindexer()).getVoltageGoal().getOffset().in(Volts) > f, "C6 nudges the feeder voltage up.");
    tap("c7");
    assertEquals(f, DoomLook.feeder(spindexer()).getVoltageGoal().getOffset().in(Volts), 1e-9, "C7 nudges it back down.");
  }
}
