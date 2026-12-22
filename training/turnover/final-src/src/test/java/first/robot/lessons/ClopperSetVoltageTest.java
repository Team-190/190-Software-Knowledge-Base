package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("clopper-set-voltage")
@DisplayName("Clopper: setting voltages")
class ClopperSetVoltageTest extends TurnoverLessonTest {
  private final ClopperBench bench = new ClopperBench();

  @Test
  @DisplayName("setRollerFloorVoltage(v) runs the roller floor at v")
  void floor() {
    bench.once(bench.clopper.setRollerFloorVoltage(Volts.of(7)));
    assertEquals(7, bench.floor.v(), 1e-6, "After setRollerFloorVoltage(7 V), the roller floor should get 7 V.");
    bench.once(bench.clopper.setRollerFloorVoltage(Volts.of(-2)));
    assertEquals(-2, bench.floor.v(), 1e-6, "And after setRollerFloorVoltage(-2 V), -2 V.");
  }

  @Test
  @DisplayName("setBallTunnelVoltage(v) runs both tunnel rollers at v")
  void tunnel() {
    bench.once(bench.clopper.setBallTunnelVoltage(Volts.of(6)));
    assertEquals(6, bench.top.v(), 1e-6, "The top tunnel roller should get the voltage.");
    assertEquals(6, bench.bottom.v(), 1e-6, "The bottom tunnel roller should get the same voltage.");
  }

  @Test
  @DisplayName("Both finish at once, and the voltage stays after they finish")
  void once() {
    assertTrue(runToEnd(bench.clopper.setRollerFloorVoltage(Volts.of(5)), 2), "setRollerFloorVoltage should finish right away.");
    assertTrue(runToEnd(bench.clopper.setBallTunnelVoltage(Volts.of(4)), 2), "setBallTunnelVoltage should finish right away.");
    bench.loops(5);
    assertEquals(5, bench.floor.v(), 1e-6, "The floor keeps its voltage after the command ends.");
    assertEquals(4, bench.top.v(), 1e-6, "The tunnel keeps its voltage after the command ends.");
  }
}
