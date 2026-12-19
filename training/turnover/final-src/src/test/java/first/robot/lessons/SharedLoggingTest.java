package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import first.robot.Robot;
import first.robot.testing.LessonTest;
import first.robot.testing.LogReceivers;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.littletonrobotics.junction.LogDataReceiver;

// REPLAY isn't tested here: finding the log to replay asks for a file, which a test can't answer.
@Tag("shared-logging")
@DisplayName("Where do the logs go?")
class SharedLoggingTest extends LessonTest {
  private static List<String> receivers(RobotMode mode) {
    return LogReceivers.addedBy(() -> Robot.addDataReceivers(mode)).stream()
        .map(LogDataReceiver::getClass)
        .map(Class::getSimpleName)
        .sorted()
        .toList();
  }

  @Test
  @DisplayName("On the real robot, logs go to a log file and to NetworkTables")
  void real() {
    assertEquals(
        List.of("NT4Publisher", "WPILOGWriter"),
        receivers(RobotMode.REAL),
        "On the robot you want a file to read after the match, and live values while it runs.");
  }

  @Test
  @DisplayName("In the simulator, logs go to NetworkTables only")
  void sim() {
    assertEquals(
        List.of("NT4Publisher"),
        receivers(RobotMode.SIM),
        "In the simulator you watch values live; nothing needs saving.");
  }
}
