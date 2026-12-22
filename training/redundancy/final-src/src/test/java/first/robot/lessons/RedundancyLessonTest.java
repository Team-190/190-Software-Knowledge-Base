package first.robot.lessons;

import first.robot.testing.LessonTest;
import first.robot.testing.Peek;
import first.robot.testing.RealRobot;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.BeforeAll;
import org.wpilib.command2.Command;
import org.wpilib.simulation.SimHooks;

/** A lesson test on Redundancy: the simulated robot is built once and shared. */
abstract class RedundancyLessonTest extends LessonTest {
  @BeforeAll
  static void startRobot() {
    SimRobot.get();
  }

  /** Runs {@code command} by hand, a loop at a time, until it finishes (at most {@code maxLoops}). Returns whether it finished. */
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

  /** A part of the simulated robot, the one every test shares: {@code drive}, {@code elevator}, ... */
  static <T> T simPart(String name) {
    return Peek.field(Peek.field(SimRobot.get(), "robotContainer"), name);
  }

  /** The class name of {@code path} (like {@code drive.gyroIO}) when Redundancy's code builds the real robot; null if missing. */
  static String realPart(String path) {
    return RealRobot.part("V2_REDUNDANCY", "robotContainer." + path);
  }
}
