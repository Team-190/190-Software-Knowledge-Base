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
}
