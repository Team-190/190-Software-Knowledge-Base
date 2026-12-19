package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.Robot;
import first.robot.testing.LessonTest;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import first.robot.util.BetterAutoChooser;
import java.util.Map;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.command2.Commands;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.DriverStationSim;

@Tag("shared-auto-teleop")
@DisplayName("Auto, then teleop")
class SharedAutoTeleopTest extends LessonTest {
  private static final String TEST_AUTO = "Practice auto (test)";

  private Robot robot;
  private BetterAutoChooser chooser;
  private String usualChoice;

  @BeforeEach
  void pickTestAuto() {
    robot = SimRobot.get();
    chooser = Peek.field(Peek.field(robot, "robotContainer"), "autoChooser");
    usualChoice = Peek.field(chooser, "selected");
    chooser.addCmd(TEST_AUTO, Commands::idle);
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    disable();
    chooser.select(TEST_AUTO);
  }

  @AfterEach
  void removeTestAuto() {
    Map<String, Supplier<Command>> routines = Peek.field(chooser, "autoRoutines");
    routines.remove(TEST_AUTO);
    Peek.set(chooser, "options", routines.keySet().toArray(new String[0]));
    disable();
    if (usualChoice != null) chooser.select(usualChoice); // put the robot's own pick back
  }

  /** The command autonomousInit() started, or null. */
  private Command started() {
    return Peek.field(robot, "autonomousCommand");
  }

  @Test
  @DisplayName("autonomousInit() starts the auto picked on the chooser")
  void autoStarts() {
    enable(RobotMode.AUTONOMOUS);
    robot.autonomousInit();
    Command auto = started();
    assertNotNull(auto, "When auto starts, ask the container for the picked auto.");
    assertEquals(TEST_AUTO, auto.getName(), "That's not the auto picked on the chooser.");
    assertTrue(isScheduled(auto), "When auto starts, the picked auto should be scheduled.");
  }

  @Test
  @DisplayName("teleopInit() stops the auto if it's still running")
  void teleopStopsAuto() {
    enable(RobotMode.AUTONOMOUS);
    robot.autonomousInit();
    Command auto = started();
    assertTrue(
        auto != null && isScheduled(auto),
        "The auto has to start before teleop can stop it (see the test above).");
    enable(RobotMode.TELEOPERATED);
    robot.teleopInit();
    assertFalse(
        CommandScheduler.getInstance().isScheduled(auto),
        "An auto still running when teleop starts would fight the driver.");
  }
}
