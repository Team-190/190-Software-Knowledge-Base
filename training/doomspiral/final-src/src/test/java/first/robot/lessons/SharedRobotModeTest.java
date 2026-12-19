package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import first.robot.Constants;
import first.robot.RobotConfig.RobotType;
import first.robot.testing.LessonTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-robot-mode")
@DisplayName("Which robot is this?")
class SharedRobotModeTest extends LessonTest {
  @Test
  @DisplayName("The simulator's build runs in SIM")
  void simulatorBuild() {
    assertEquals(
        RobotMode.SIM,
        Constants.modeFor(RobotType.V1_DOOMSPIRAL_SIM, false),
        "A build made for the simulator should always be in SIM.");
  }

  @Test
  @DisplayName("The real robot's build, on the robot, runs in REAL")
  void realBuildOnRobot() {
    assertEquals(
        RobotMode.REAL,
        Constants.modeFor(RobotType.V1_DOOMSPIRAL, true),
        "This build is for the real robot, and it's running on real hardware.");
  }

  @Test
  @DisplayName("The real robot's build, on a laptop, replays a log")
  void realBuildOnLaptop() {
    assertEquals(
        RobotMode.REPLAY,
        Constants.modeFor(RobotType.V1_DOOMSPIRAL, false),
        "This build is for the real robot, but it isn't on real hardware. What's left for it to do?");
  }
}
