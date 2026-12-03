package first.robot;

import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.framework.TimedRobot;

/**
 * Robot.java coordinates everything the robot does. With command-based code it mostly just runs
 * the CommandScheduler and hands control to RobotContainer.
 */
public class Robot extends TimedRobot {
  private final RobotContainer robotContainer = new RobotContainer();
  private Command autonomousCommand;

  // #region periodic
  @Override
  public void robotPeriodic() {
    // Runs every scheduled command one step, every 20 ms.
    // #student 13-keeping-a-schedule Run the command scheduler every loop.
    CommandScheduler.getInstance().run();
    // #else
    // #endstudent
  }
  // #endregion

  // #region autonomous
  @Override
  public void autonomousInit() {
    // #student 13-keeping-a-schedule Get the auto command from the container and schedule it.
    autonomousCommand = robotContainer.getAutonomousCommand();
    CommandScheduler.getInstance().schedule(autonomousCommand);
    // #else
    // #endstudent
  }

  @Override
  public void autonomousExit() {
    // #student 13-keeping-a-schedule If an auto command is running, cancel it.
    if (autonomousCommand != null) {
      autonomousCommand.cancel();
    }
    // #else
    // #endstudent
  }
  // #endregion
}
