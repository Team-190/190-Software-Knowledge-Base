package first.robot.lessons;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;

/** A test of Turnover's RobotState, with the robot wherever the test puts it, on the blue alliance unless it says. */
abstract class TurnoverRobotStateTest extends TurnoverLessonTest {
  protected final RobotStateBench bench = new RobotStateBench();

  @BeforeEach
  @AfterEach
  void blueAlliance() {
    RobotStateBench.alliance("blue");
  }
}
