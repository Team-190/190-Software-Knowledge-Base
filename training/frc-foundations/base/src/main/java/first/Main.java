package first;

import first.robot.Robot;
import org.wpilib.framework.RobotBase;

/** Do not add anything here; all setup belongs in Robot and RobotContainer. */
public final class Main {
  private Main() {}

  public static void main(String... args) {
    RobotBase.startRobot(Robot::new);
  }
}
