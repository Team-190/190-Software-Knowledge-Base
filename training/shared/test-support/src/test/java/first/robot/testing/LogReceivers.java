package first.robot.testing;

import java.util.ArrayList;
import java.util.List;
import org.littletonrobotics.junction.LogDataReceiver;
import org.littletonrobotics.junction.Logger;

/**
 * What AdvantageKit's {@code Logger} sends logs to. AdvantageKit has no getter for its data
 * receivers, so this reads them from inside it.
 */
public final class LogReceivers {
  private LogReceivers() {}

  private static Object thread() {
    return Peek.staticField(Logger.class, "receiverThread");
  }

  /** The data receivers added so far. */
  public static List<LogDataReceiver> all() {
    Object thread = thread();
    synchronized (thread) {
      List<LogDataReceiver> receivers = Peek.field(thread, "dataReceivers");
      return new ArrayList<>(receivers);
    }
  }

  /**
   * Runs {@code addReceivers}, returns the receivers it added, and removes them again, so the test
   * leaves the logger as it found it.
   */
  public static List<LogDataReceiver> addedBy(Runnable addReceivers) {
    List<LogDataReceiver> before = all();
    // AdvantageKit ignores new receivers once it has started (another test may have built the robot),
    // so look "not started" while the lesson's code runs.
    boolean running = Peek.staticField(Logger.class, "running");
    Peek.setStatic(Logger.class, "running", false);
    try {
      addReceivers.run();
    } finally {
      Peek.setStatic(Logger.class, "running", running);
    }
    Object thread = thread();
    synchronized (thread) {
      List<LogDataReceiver> receivers = Peek.field(thread, "dataReceivers");
      List<LogDataReceiver> added = new ArrayList<>();
      for (int i = receivers.size() - 1; i >= 0; i--) {
        if (!before.contains(receivers.get(i))) {
          added.add(0, receivers.remove(i));
        }
      }
      return added;
    }
  }
}
