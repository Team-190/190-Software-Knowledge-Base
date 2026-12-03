package first;

// #region import
import first.robot.Robot;
import org.wpilib.framework.RobotBase;
// #endregion

/** The starting line: the computer always begins running our program here. */
public final class Main {
  private Main() {}

  // #region main
  public static void main(String... args) {
    // #student 04-making-it-move Start the robot: WPILib's RobotBase has a startRobot method that takes a way to build your Robot (Robot::new).
    RobotBase.startRobot(Robot::new);
    // #else
    // #endstudent
  }
  // #endregion
}
