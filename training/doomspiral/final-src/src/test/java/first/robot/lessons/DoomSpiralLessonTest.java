package first.robot.lessons;

import first.robot.testing.LessonTest;
import first.robot.testing.Peek;
import first.robot.testing.RealRobot;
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

  /** A part of the simulated robot, the one every test shares: {@code drive}, {@code intake}, ... */
  static <T> T simPart(String name) {
    return Peek.field(Peek.field(SimRobot.get(), "robotContainer"), name);
  }

  /**
   * What a part of the real robot is made of: the class name of {@code path} (like {@code
   * drive.gyroIO}) when DoomSpiral's own code builds the real robot. Null if that part isn't there.
   */
  static String realPart(String path) {
    return RealRobot.part("V1_DOOMSPIRAL", "robotContainer." + path);
  }

  /** Takes {@code subsystem} off the scheduler, so only the test runs its periodic(). */
  static <T extends Subsystem> T offScheduler(T subsystem) {
    if (subsystem != null) CommandScheduler.getInstance().unregisterSubsystem(subsystem);
    return subsystem;
  }
}
