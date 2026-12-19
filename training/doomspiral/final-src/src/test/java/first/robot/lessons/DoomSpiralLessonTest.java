package first.robot.lessons;

import first.robot.testing.LessonTest;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.BeforeAll;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.command2.Subsystem;
import org.wpilib.simulation.SimHooks;

/**
 * A lesson test for DoomSpiral. Building the robot once starts GompeiLib (which DoomSpiral's constants need)
 * and AdvantageKit, the same as on the real robot.
 */
abstract class DoomSpiralLessonTest extends LessonTest {
  @BeforeAll
  static void startRobot() {
    SimRobot.get();
  }

  /**
   * Runs {@code command} by hand, a loop at a time, until it finishes (at most {@code maxLoops}).
   * Returns whether it finished.
   */
  static boolean runToEnd(Command command, int maxLoops) {
    command.initialize();
    for (int i = 0; i < maxLoops; i++) {
      if (command.isFinished()) {
        command.end(false);
        return true;
      }
      SimHooks.stepTiming(LOOP);
      command.execute();
    }
    boolean finished = command.isFinished();
    command.end(!finished);
    return finished;
  }

  static boolean runToEnd(Command command) {
    return runToEnd(command, 5);
  }

  /** Takes {@code subsystem} off the scheduler, so only the test runs its periodic(). */
  static <T extends Subsystem> T offScheduler(T subsystem) {
    if (subsystem != null) CommandScheduler.getInstance().unregisterSubsystem(subsystem);
    return subsystem;
  }
}
