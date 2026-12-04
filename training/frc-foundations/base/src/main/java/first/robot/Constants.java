package first.robot;

import org.wpilib.framework.RobotBase;

/** Robot-wide constants. Subsystem-specific numbers live next to their subsystem. */
public final class Constants {
  private Constants() {}

  public static final double LOOP_PERIOD_SECONDS = 0.02;

  // #region mode
  /** Which kind of hardware the code is talking to right now. */
  public enum Mode {
    /** A real robot. */
    REAL,
    /** The physics simulator (your laptop or the training server). */
    SIM,
    /** Re-running a recorded log through the code (AdvantageKit replay). */
    REPLAY
  }

  /** Set to true to replay a log file instead of simulating. */
  private static final boolean REPLAY = false;

  public static Mode getMode() {
    if (RobotBase.isReal()) return Mode.REAL;
    return REPLAY ? Mode.REPLAY : Mode.SIM;
  }
  // #endregion
}
