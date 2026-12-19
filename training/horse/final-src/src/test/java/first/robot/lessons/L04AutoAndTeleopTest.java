package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.Robot;
import first.robot.testing.LessonTest;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.littletonrobotics.junction.networktables.LoggedNetworkChooser;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.hardware.hal.RobotMode;

@Tag("04-auto-and-teleop")
@DisplayName("04 Auto, then teleop")
class L04AutoAndTeleopTest extends LessonTest {
  private static final String TEST_AUTO = "Lesson 04 test auto";

  private Robot robot;
  private LoggedNetworkChooser<Command> chooser;
  private String usualDefault;
  private final Command auto = Commands.idle().withName(TEST_AUTO);

  @BeforeEach
  void pickTestAuto() {
    robot = SimRobot.get();
    chooser = Peek.field(Peek.field(robot, "robotContainer"), "autoChooser");
    usualDefault = Peek.field(chooser, "defaultChoice");
    chooser.addDefault(TEST_AUTO, auto);
  }

  @AfterEach
  void removeTestAuto() {
    chooser.remove(TEST_AUTO);
    if (!usualDefault.isEmpty()) chooser.setDefault(usualDefault); // put the robot's own default back
  }

  @Test
  @DisplayName("autonomousInit() starts the auto picked on the chooser")
  void autoStarts() {
    enable(RobotMode.AUTONOMOUS);
    robot.autonomousInit();
    assertTrue(isScheduled(auto), "When auto starts, the picked auto should be scheduled.");
  }

  @Test
  @DisplayName("teleopInit() stops the auto if it's still running")
  void teleopStopsAuto() {
    enable(RobotMode.AUTONOMOUS);
    robot.autonomousInit();
    assertTrue(isScheduled(auto), "The auto has to start before teleop can stop it (see the test above).");
    enable(RobotMode.TELEOPERATED);
    robot.teleopInit();
    assertFalse(isScheduled(auto), "An auto still running when teleop starts would fight the driver.");
  }
}
