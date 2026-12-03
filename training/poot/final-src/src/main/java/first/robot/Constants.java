package first.robot;

import org.wpilib.framework.RobotBase;

public final class Constants {
  public static final boolean TUNING_MODE = false;
  public static final double LOOP_PERIOD_SECONDS = 0.02;
  public static final RobotType ROBOT = RobotType.V3_POOT_SIM;

  public static Mode getMode() {
    // #student reef-robot-mode Return REAL, REPLAY or SIM for Constants.ROBOT (real robot entry vs _SIM entry).
    switch (ROBOT) {
      case V3_POOT:
        return RobotBase.isReal() ? Mode.REAL : Mode.REPLAY;

      case V3_POOT_SIM:
        return Mode.SIM;

      default:
        return Mode.REAL;
    }
    // #else
    // return Mode.SIM;
    // #endstudent
  }

  public enum Mode {
    REAL,
    SIM,
    REPLAY
  }

  public enum RobotType {
    V3_POOT_SIM,
    V3_POOT,
  }
}
