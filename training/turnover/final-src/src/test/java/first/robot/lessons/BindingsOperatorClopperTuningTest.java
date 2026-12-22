package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.units.VoltageUnit;

@Tag("bindings-operator-clopper-tuning")
@DisplayName("Operator: clopper tuning")
class BindingsOperatorClopperTuningTest extends TurnoverControlsTest {
  @ParameterizedTest(name = "{0}/{1}: {2}")
  @CsvSource({"b6, b7, rollerFloorSetpoint", "c6, c7, ballTunnelTopSetpoint", "d6, d7, ballsToWallSetpoint"})
  @DisplayName("Each pair of keys nudges one set of rollers faster/slower")
  void nudges(String up, String down, String setpoint) {
    V2_TurnoverClopper clopper = part("clopper");
    Setpoint<VoltageUnit> s = Peek.field(clopper, setpoint);
    double before = s.getOffset().in(Volts);
    tap(up);
    assertTrue(s.getOffset().in(Volts) > before, up.toUpperCase() + " nudges " + setpoint + " up.");
    tap(down);
    assertEquals(before, s.getOffset().in(Volts), 1e-9, down.toUpperCase() + " nudges it back down.");
  }

  @Test
  @DisplayName("Holding F3 feeds (tunnel and floor); letting go stops them")
  void feed() {
    V2_TurnoverClopper clopper = part("clopper");
    Setpoint<VoltageUnit> floor = Peek.field(clopper, "rollerFloorSetpoint");
    Setpoint<VoltageUnit> tunnel = Peek.field(clopper, "ballTunnelTopSetpoint");
    key("f3", true);
    assertEquals(V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts), floor.getSetpoint().in(Volts), 1e-9, "F3 held: roller floor at its feed voltage.");
    assertEquals(V2_TurnoverClopperConstants.BALL_TUNNEL_FEED_VOLTAGE.in(Volts), tunnel.getSetpoint().in(Volts), 1e-9, "F3 held: tunnel at its feed voltage.");
    key("f3", false);
    assertEquals(0, floor.getSetpoint().in(Volts), 1e-9, "Letting go stops the floor.");
    assertEquals(0, tunnel.getSetpoint().in(Volts), 1e-9, "Letting go stops the tunnel.");
  }
}
