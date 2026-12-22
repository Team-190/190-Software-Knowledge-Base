package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.RobotState;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimberConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Poot's climber: done climbing, releasing, winching. */
class ClimberTest extends PootLessonTest {
  @AfterEach
  void notReady() {
    RobotState.setClimberReady(false);
  }

  private static boolean climbedAt(double radians) {
    ClimberBench b = new ClimberBench();
    b.winch.radians = radians;
    b.loop();
    return Peek.field(b.climber, "isClimbed");
  }

  @Test
  @Tag("poot-climber-climbed")
  @DisplayName("Climbed once the winch has wound past the climbed count")
  void climbed() {
    double done = V3_PootClimberConstants.CLIMBER_CLIMBED_RADIANS;
    assertFalse(climbedAt(0), "At 0 rad the winch hasn't wound at all.");
    assertFalse(climbedAt(done + 5), "5 rad short of " + done + " isn't climbed yet. (The count goes down as it winds.)");
    assertTrue(climbedAt(done - 5), "Past " + done + " rad, the climb is done.");
  }

  @Test
  @Tag("poot-climber-release")
  @DisplayName("Release: the roller spins out and the winch unwinds slowly")
  void releaseRuns() {
    ClimberBench b = new ClimberBench();
    var release = b.climber.releaseClimber();
    release.initialize();
    for (int i = 0; i < 3; i++) {
      b.loop();
      release.execute();
    }
    b.loop();
    assertEquals(12, b.roller.volts, 1e-6, "Releasing, the roller spins out (12 V).");
    assertTrue(b.winch.lowestVolts < 0 && b.winch.lowestVolts > -3, "Releasing, the winch should unwind gently (a small negative voltage), not " + b.winch.lowestVolts + " V.");
    release.end(true);
  }

  @Test
  @Tag("poot-climber-release")
  @DisplayName("Release ends once deployed, stops the winch, and the climber is ready")
  void releaseEnds() {
    ClimberBench b = new ClimberBench();
    int loops = b.run(b.climber.releaseClimber(), 200);
    assertNotEquals(-1, loops, "The release should end once the winch reaches CLIMBER_CLIMBED_DEPLOYED_RADIANS.");
    assertTrue(b.winch.radians <= V3_PootClimberConstants.CLIMBER_CLIMBED_DEPLOYED_RADIANS + 1, "It ended before the winch was deployed (at " + b.winch.radians + " rad).");
    assertEquals(0, b.winch.volts, 1e-6, "When the release ends, stop the winch.");
    assertTrue(RobotState.isClimberReady(), "After the release, tell RobotState the climber is ready.");
  }

  @Test
  @Tag("poot-climber-release")
  @DisplayName("The override ends the release early")
  void releaseOverride() {
    ClimberBench b = new ClimberBench();
    var set = b.climber.manualDeployOverride(true);
    set.initialize();
    set.execute();
    int loops = b.run(b.climber.releaseClimber(), 200);
    assertTrue(loops > 0 && loops <= 3, "With the override on, the release should end right away (took " + loops + " loops).");
    assertTrue(RobotState.isClimberReady(), "Overridden, the climber is still marked ready.");
  }

  @Test
  @Tag("poot-climber-winch")
  @DisplayName("Winching: the roller stops and the winch winds at full voltage until climbed")
  void winch() {
    ClimberBench b = new ClimberBench();
    b.roller.volts = 5;
    int loops = b.run(b.climber.winchClimber(), 200);
    assertEquals(-12, b.winch.lowestVolts, 1e-6, "Winching uses the full -12 V.");
    assertEquals(0, b.roller.volts, 1e-6, "Winching, the roller should stop.");
    assertNotEquals(-1, loops, "The winch should stop once the climb is done.");
    assertTrue(b.winch.radians <= V3_PootClimberConstants.CLIMBER_CLIMBED_RADIANS, "It stopped before the climb was done (at " + b.winch.radians + " rad).");
    assertEquals(0, b.winch.volts, 1e-6, "When the climb is done, stop the winch.");
  }
}
