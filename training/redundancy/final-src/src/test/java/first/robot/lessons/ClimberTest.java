package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.shared.climber.ClimberConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** The shared climber: ready switches, releasing, winching. */
class ClimberTest extends RedundancyLessonTest {
  private static final double DELAY = ClimberConstants.CLIMBER_TIMING_CONFIG.REDUNDANCY_DELAY_SECONDS();

  @Test
  @Tag("reef-climber-ready")
  @DisplayName("Both switches pressed long enough: ready")
  void bothPressed() {
    ClimberBench b = new ClimberBench();
    b.winch.one = true;
    b.winch.two = true;
    b.loop();
    assertFalse(b.climber.climberReady(), "The switches were only just pressed: wait " + DELAY + " s to be sure.");
    for (int i = 0; i < (int) Math.ceil(DELAY / 0.02) + 5; i++) {
      b.loop();
      b.climber.climberReady();
    }
    assertTrue(b.climber.climberReady(), "Both switches have been pressed for longer than " + DELAY + " s: the climber is ready.");
  }

  @Test
  @Tag("reef-climber-ready")
  @DisplayName("Neither switch pressed: not ready")
  void nonePressed() {
    ClimberBench b = new ClimberBench();
    for (int i = 0; i < 50; i++) {
      b.loop();
      assertFalse(b.climber.climberReady(), "Neither switch is pressed.");
    }
  }

  @Test
  @Tag("reef-climber-release")
  @DisplayName("Release unwinds the winch slowly until it has turned 20 rad, then stops")
  void release() {
    ClimberBench b = new ClimberBench();
    int loops = b.run(b.climber.releaseClimber(), 300);
    assertTrue(b.winch.highestVolts > 0 && b.winch.highestVolts < 3, "Releasing, the winch should unwind gently (a small positive voltage), not " + b.winch.highestVolts + " V.");
    assertNotEquals(-1, loops, "The release should end once the winch has turned 20 rad.");
    assertTrue(b.winch.radians >= 20 && b.winch.radians < 22, "It should stop at 20 rad (stopped at " + b.winch.radians + ").");
    assertEquals(0, b.winch.volts, 1e-6, "When the release ends, stop the winch.");
  }

  @Test
  @Tag("reef-climber-winch")
  @DisplayName("Winching runs at full voltage until climbed, then stops")
  void winch() {
    ClimberBench b = new ClimberBench();
    int loops = b.run(b.climber.winchClimber(), 300);
    assertEquals(12, b.winch.highestVolts, 1e-6, "Winching uses the full 12 V.");
    assertNotEquals(-1, loops, "The winch should stop once the climb is done.");
    assertTrue(b.winch.radians >= ClimberConstants.CLIMBER_CLIMBED_RADIANS, "It stopped before the climb was done (at " + b.winch.radians + " rad).");
    assertEquals(0, b.winch.volts, 1e-6, "When the climb is done, stop the winch.");
  }
}
