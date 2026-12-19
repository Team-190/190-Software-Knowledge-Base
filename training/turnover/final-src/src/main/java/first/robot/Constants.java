package first.robot;

import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import first.robot.RobotConfig.RobotType;
import org.wpilib.framework.RobotBase;

public final class Constants {
  public static final boolean TUNING_MODE = false;
  public static final double LOOP_PERIOD_SECONDS = 0.02;

  public static RobotMode getMode() {
    // #student shared-robot-mode Pass modeFor() this build's robot type, and whether the code is running on real hardware.
    return modeFor(RobotConfig.ROBOT, RobotBase.isReal());
    // #else
    // return modeFor(RobotConfig.ROBOT, false);
    // #endstudent
  }

  /** The mode a robot type means, on real hardware ({@code isReal}) or not. */
  public static RobotMode modeFor(RobotType robot, boolean isReal) {
    // #student shared-robot-mode Return REAL, REPLAY, or SIM for this robot type (and whether it's on real hardware).
    switch (robot) {
      case V0_FUNKY, V1_DOOMSPIRAL, V2_TURNOVER:
        return isReal ? RobotMode.REAL : RobotMode.REPLAY;

      case V0_FUNKY_SIM, V1_DOOMSPIRAL_SIM, V2_TURNOVER_SIM:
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
