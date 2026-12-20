package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import first.robot.testing.LessonTest;
import first.robot.testing.Pretend;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/**
 * Asks your {@code Constants.getMode()} what it answers for each robot type, on and off real hardware.
 * Any code that gives the right answers passes.
 */
@Tag("shared-robot-mode")
@DisplayName("Which robot is this?")
class SharedRobotModeTest extends LessonTest {
  private static Object mode(String robot, boolean onRealHardware) {
    return Pretend.robot(robot).onRealHardware(onRealHardware).call("first.robot.Constants", "getMode");
  }

  @Test
  @DisplayName("The simulator's build runs in SIM")
  void simulatorBuild() {
    assertEquals(RobotMode.SIM, mode("V1_DOOMSPIRAL_SIM", false), "A build made for the simulator should always be in SIM.");
    assertEquals(RobotMode.SIM, mode("V1_DOOMSPIRAL_SIM", true), "A build made for the simulator is in SIM even if it ends up on real hardware.");
  }

  @Test
  @DisplayName("The real robot's build, on the robot, runs in REAL")
  void realBuildOnRobot() {
    assertEquals(RobotMode.REAL, mode("V1_DOOMSPIRAL", true), "This build is for the real robot, and it's running on real hardware.");
  }

  @Test
  @DisplayName("The real robot's build, on a laptop, replays a log")
  void realBuildOnLaptop() {
    assertEquals(
        RobotMode.REPLAY,
        mode("V1_DOOMSPIRAL", false),
        "This build is for the real robot, but it isn't on real hardware. What's left for it to do?");
  }
}
