package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("spindexer-commands")
@DisplayName("Spindexer: commands")
class SpindexerCommandsTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("setVoltage runs the spindexer, feeder and kicker at the voltages given")
  void setVoltage() {
    SpindexerBench b = new SpindexerBench();
    b.once(b.spindexer.setVoltage(5, 6, 7));
    assertEquals(5, b.motor.volts, 1e-9, "setVoltage(5, 6, 7): the spindexer motor at 5 V.");
    assertEquals(6, b.goal("feeder"), 1e-9, "The feeder at 6 V.");
    assertEquals(7, b.goal("kicker"), 1e-9, "The kicker at 7 V.");
  }

  @Test
  @DisplayName("setSpindexerOnlyVoltage spins only the spindexer")
  void spindexerOnly() {
    SpindexerBench b = new SpindexerBench();
    b.once(b.spindexer.setVoltage(5, 6, 7));
    b.once(b.spindexer.setSpindexerOnlyVoltage(3));
    assertEquals(3, b.motor.volts, 1e-9, "setSpindexerOnlyVoltage(3): the spindexer at 3 V.");
    assertEquals(0, b.goal("feeder"), 1e-9, "The feeder stops.");
    assertEquals(0, b.goal("kicker"), 1e-9, "The kicker stops.");
  }

  @Test
  @DisplayName("stopSpindexer stops all three")
  void stop() {
    SpindexerBench b = new SpindexerBench();
    b.once(b.spindexer.setVoltage(5, 6, 7));
    b.once(b.spindexer.stopSpindexer());
    assertEquals(0, b.motor.volts, 1e-9, "stopSpindexer: the spindexer motor gets 0 V.");
    assertEquals(0, b.goal("feeder"), 1e-9, "The feeder stops.");
    assertEquals(0, b.goal("kicker"), 1e-9, "The kicker stops.");
  }
}
