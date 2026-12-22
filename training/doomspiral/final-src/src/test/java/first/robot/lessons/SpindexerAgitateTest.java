package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;

@Tag("spindexer-agitate")
@DisplayName("Spindexer: agitating")
class SpindexerAgitateTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("Forward, then backward, at the agitation voltage, a quarter second each, over and over")
  void agitate() {
    SpindexerBench b = new SpindexerBench();
    double v = V1_DoomSpiralSpindexerConstants.SPINDEXER_AGITATION_VOLTAGE;
    b.once(b.spindexer.setVoltage(5, 6, 7));
    Command c = b.spindexer.agitateSpindexer();
    c.initialize();
    List<Double> volts = new ArrayList<>();
    for (int i = 0; i < 100; i++) { // 2 s
      c.execute();
      b.loop();
      volts.add(b.motor.volts);
      assertFalse(c.isFinished(), "Agitating keeps going until something else takes over.");
    }
    c.end(true);
    assertEquals(v, volts.get(2), 1e-9, "It starts forward, at the agitation voltage (" + v + " V).");
    // Split it into runs of the same voltage: each should be ±v, flipping, about a quarter second long.
    List<int[]> runs = new ArrayList<>(); // {start, length}
    for (int i = 0; i < volts.size(); i++) {
      if (i == 0 || !volts.get(i).equals(volts.get(i - 1))) runs.add(new int[] {i, 0});
      runs.get(runs.size() - 1)[1]++;
    }
    assertTrue(runs.size() >= 6, "In 2 s it should flip direction about 8 times; it flipped " + (runs.size() - 1) + " times.");
    for (int r = 0; r < runs.size(); r++) {
      double at = volts.get(runs.get(r)[0]);
      assertEquals(v, Math.abs(at), 1e-9, "Always at the agitation voltage, forward or back (saw " + at + " V).");
      if (r > 0) assertEquals(-volts.get(runs.get(r - 1)[0]), at, 1e-9, "Each step flips direction.");
      if (r > 0 && r < runs.size() - 1) {
        double seconds = runs.get(r)[1] * LOOP;
        assertTrue(seconds > 0.2 && seconds < 0.34, "Each direction lasts a quarter second (one lasted " + seconds + " s).");
      }
    }
    assertEquals(0, b.goal("feeder"), 1e-9, "Only the spindexer: the feeder stays stopped.");
    assertEquals(0, b.goal("kicker"), 1e-9, "Only the spindexer: the kicker stays stopped.");
  }
}
