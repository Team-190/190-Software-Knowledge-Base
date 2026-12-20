package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.testing.LogReceivers;
import first.robot.testing.RealRobot;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/**
 * Checks which log receivers your robot's start-up adds: on the real robot (built with your code, no
 * robot attached) and in the simulator. However you wrote it, the receivers are what count.
 */
// REPLAY isn't tested here: finding the log to replay asks for a file, which a test can't answer.
@Tag("shared-logging")
@DisplayName("Where do the logs go?")
class SharedLoggingTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("On the real robot, logs go to a log file and to NetworkTables")
  void real() {
    assertEquals(
        List.of("NT4Publisher", "WPILOGWriter"),
        RealRobot.logReceivers("V1_DOOMSPIRAL"),
        "On the robot you want a file to read after the match, and live values while it runs.");
  }

  @Test
  @DisplayName("In the simulator, logs go to NetworkTables only")
  void sim() {
    assertEquals(
        List.of("NT4Publisher"),
        RealRobot.names(LogReceivers.all()),
        "In the simulator you watch values live; nothing needs saving.");
  }
}
