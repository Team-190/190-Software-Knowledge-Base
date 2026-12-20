package first.robot;

import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import org.wpilib.framework.RobotBase;

public final class Constants {
  public static final boolean TUNING_MODE = true;
  public static final double LOOP_PERIOD_SECONDS = 0.02;

  public static RobotMode getMode() {
    // #student 01-robot-mode Return REAL, REPLAY, or SIM depending on RobotConfig.ROBOT (and whether this is a real robot).
    switch (RobotConfig.ROBOT) {
      case V3_Horse:
        return RobotBase.isReal() ? RobotMode.REAL : RobotMode.REPLAY;

      case V3_Horse_SIM:
        return RobotMode.SIM;

      default:
        return RobotMode.REAL;
    }
    // #else
    // return RobotMode.SIM;
    // #endstudent
  }

  public static void main(String... args) {
    if (getMode().equals(RobotMode.SIM)) {
      System.err.println("Cannot deploy, invalid mode selected: " + RobotConfig.ROBOT);
      System.exit(1);
    }
  }
}
