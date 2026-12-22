package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.RobotMode;

@Tag("clopper-jam-detect")
@DisplayName("Clopper: jam detection")
class ClopperJamDetectTest extends TurnoverLessonTest {
  private final ClopperBench bench = new ClopperBench();

  @BeforeEach
  void enabled() {
    enable(RobotMode.TELEOPERATED); // the reverse is a command, and commands only run while enabled
    // Turnover's jam trigger holds "jammed" for 3 s after the current drops (and starts out that
    // way), so let it run normally first.
    bench.tunnel(6);
    bench.loops(175);
  }
  private static final double REVERSE = V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_REVERSE_VOLTAGE.in(Volts);
  private static final double JAM = V2_TurnoverClopperConstants.BALLS_TO_WALL_CURRENT_THRESHOLD + 5;

  @Test
  @DisplayName("High side-roller current while the tunnel runs reverses the side rollers")
  void reverses() {
    bench.side.torqueAmps = JAM;
    bench.loops(15); // 0.3 s
    assertEquals(REVERSE, bench.side.v(), 1e-6, "The side rollers have pulled hard for 0.3 s: that's a jam, so reverse them.");
  }

  @Test
  @DisplayName("It reverses for about a second, then goes forward again")
  void forAboutASecond() {
    bench.side.torqueAmps = JAM;
    bench.loops(15);
    bench.side.torqueAmps = 0;
    bench.loops(25); // 0.5 s later: still reversing
    assertEquals(REVERSE, bench.side.v(), 1e-6, "Keep reversing for about a second.");
    bench.loops(50); // 1.5 s after the jam
    assertNotEquals(REVERSE, bench.side.v(), 1e-6, "After about a second, stop reversing.");
  }

  @Test
  @DisplayName("A short spike (under 0.1 s) isn't a jam")
  void spike() {
    bench.side.torqueAmps = JAM;
    bench.loops(3); // 0.06 s
    bench.side.torqueAmps = 0;
    bench.loops(10);
    assertNotEquals(REVERSE, bench.side.v(), 1e-6, "Wait for the current to stay high for a moment (debounce) before calling it a jam.");
  }

  @Test
  @DisplayName("High current with the tunnel stopped isn't a jam")
  void tunnelStopped() {
    bench.tunnel(0);
    bench.side.torqueAmps = JAM;
    bench.loops(20);
    assertNotEquals(REVERSE, bench.side.v(), 1e-6, "Only count a jam while both tunnel rollers run.");
  }
}
