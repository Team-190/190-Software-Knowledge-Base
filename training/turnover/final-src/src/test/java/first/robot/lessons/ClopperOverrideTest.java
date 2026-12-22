package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;

@Tag("clopper-override")
@DisplayName("Clopper: overriding the floor")
class ClopperOverrideTest extends TurnoverLessonTest {
  private final ClopperBench bench = new ClopperBench();

  @Test
  @DisplayName("While it runs, the floor runs at the override voltage, whatever its normal setpoint")
  void overrides() {
    bench.setNormal("rollerFloorSetpoint", 9);
    Command c = bench.clopper.setOverrideRollerFloorVoltage(Volts.of(-4));
    bench.start(c);
    bench.loops(3);
    assertEquals(-4, bench.floor.v(), 1e-6, "While the override runs, the floor should be at its voltage (-4 V here).");
    c.end(true);
  }

  @Test
  @DisplayName("When it ends, the floor goes back to its normal setpoint")
  void cleansUp() {
    bench.setNormal("rollerFloorSetpoint", 9);
    Command c = bench.clopper.setOverrideRollerFloorVoltage(Volts.of(-4));
    bench.start(c);
    c.end(true);
    bench.loops(2);
    assertEquals(9, bench.floor.v(), 1e-6, "Once the override ends, the floor should go back to its normal setpoint (9 V here).");
  }

  @Test
  @DisplayName("It keeps running until something stops it, and it uses the clopper")
  void holds() {
    Command c = bench.clopper.setOverrideRollerFloorVoltage(Volts.of(3));
    c.initialize();
    for (int i = 0; i < 10; i++) {
      bench.loop();
      c.execute();
    }
    assertTrue(!c.isFinished(), "The override lasts while its button is held, so it shouldn't finish by itself.");
    c.end(true);
    assertTrue(c.getRequirements().contains(bench.clopper), "The override uses the clopper: list it as the command's subsystem.");
  }
}
