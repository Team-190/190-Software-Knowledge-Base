package first.robot.lessons;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;

/** A lesson test about RobotState: on blue unless it says otherwise. */
abstract class DoomSpiralRobotStateTest extends DoomSpiralLessonTest {
  protected final DoomRobotStateBench bench = new DoomRobotStateBench();

  @BeforeEach
  @AfterEach
  void blueAlliance() {
    DoomRobotStateBench.alliance("blue");
  }
}
