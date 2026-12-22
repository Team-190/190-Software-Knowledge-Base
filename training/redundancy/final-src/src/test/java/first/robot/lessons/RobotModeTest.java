package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.testing.LessonTest;
import first.robot.testing.Pretend;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/**
 * Asks your {@code Constants.getMode()} what it answers for each robot type, on and off real hardware.
 * Any code that gives the right answers passes.
 */
@Tag("reef-robot-mode")
@DisplayName("Which robot is this?")
class RobotModeTest extends LessonTest {
  /** The mode's name (the robot's own classes are reloaded for each pretend robot, so compare names). */
  private static String mode(String robot, boolean onRealHardware) {
    return String.valueOf(Pretend.robot(robot).onRealHardware(onRealHardware).call("first.robot.Constants", "getMode"));
  }

  @Test
  @DisplayName("The simulator's build runs in SIM")
  void simulatorBuild() {
    assertEquals("SIM", mode("V2_REDUNDANCY_SIM", false), "A build made for the simulator should always be in SIM.");
    assertEquals("SIM", mode("V2_REDUNDANCY_SIM", true), "A build made for the simulator is in SIM even if it ends up on real hardware.");
  }

  @Test
  @DisplayName("The real robot's build, on the robot, runs in REAL")
  void realBuildOnRobot() {
    assertEquals("REAL", mode("V2_REDUNDANCY", true), "This build is for the real robot, and it's running on real hardware.");
  }

  @Test
  @DisplayName("The real robot's build, on a laptop, replays a log")
  void realBuildOnLaptop() {
    assertEquals(
        "REPLAY",
        mode("V2_REDUNDANCY", false),
        "This build is for the real robot, but it isn't on real hardware. What's left for it to do?");
  }
}
