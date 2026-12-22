package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.utility.VirtualSubsystem;
import first.robot.Robot;
import first.robot.testing.LessonTest;
import first.robot.testing.SimRobot;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.command2.Commands;
import org.wpilib.hardware.hal.RobotMode;

@Tag("reef-robot-periodic")
@DisplayName("Every 20 ms")
class RobotPeriodicTest extends LessonTest {
  private static final List<String> calls = new ArrayList<>();

  // Made once: GompeiLib keeps every virtual subsystem forever.
  private static final VirtualSubsystem virtual =
      new VirtualSubsystem() {
        @Override
        public void periodic() {
          calls.add("virtual subsystem");
        }
      };

  private Robot robot;

  @BeforeEach
  void setUp() {
    robot = SimRobot.get();
    robot.disabledInit(); // as the robot starts: disabled, which tells RobotState its mode
    enable(RobotMode.TELEOPERATED);
    calls.clear();
  }

  private void oneLoop() {
    CommandScheduler.getInstance().schedule(Commands.run(() -> calls.add("command")));
    calls.clear();
    robot.robotPeriodic();
  }

  @Test
  @DisplayName("robotPeriodic() runs the scheduled commands")
  void runsCommands() {
    oneLoop();
    assertEquals(1, calls.stream().filter("command"::equals).count(), "A scheduled command should run once per loop.");
  }

  @Test
  @DisplayName("robotPeriodic() runs the virtual subsystems")
  void runsVirtualSubsystems() {
    oneLoop();
    assertEquals(
        1,
        calls.stream().filter("virtual subsystem"::equals).count(),
        "Virtual subsystems aren't run by the command scheduler. Something else has to call them.");
  }

  @Test
  @DisplayName("Virtual subsystems run before commands")
  void order() {
    oneLoop();
    assertEquals(
        List.of("virtual subsystem", "command"),
        calls,
        "Commands should see what the virtual subsystems worked out in this loop, not the last one.");
  }
}
