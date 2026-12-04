package first.robot;

import org.littletonrobotics.junction.LogFileUtil;
import org.littletonrobotics.junction.LoggedRobot;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.networktables.NT4Publisher;
import org.littletonrobotics.junction.wpilog.WPILOGReader;
import org.littletonrobotics.junction.wpilog.WPILOGWriter;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;

/** Same shape as 190's competition Robot.java: AdvantageKit logging, then hand off to RobotContainer. */
public class Robot extends LoggedRobot {
  private final RobotContainer robotContainer;
  private Command autonomousCommand;

  public Robot() {
    // #region logging
    switch (Constants.getMode()) {
      case REAL -> {
        Logger.addDataReceiver(new WPILOGWriter()); // log file on the robot's USB stick
        Logger.addDataReceiver(new NT4Publisher()); // live data for AdvantageScope
      }
      case SIM -> Logger.addDataReceiver(new NT4Publisher());
      case REPLAY -> {
        setUseTiming(false); // replay as fast as possible
        String logPath = LogFileUtil.findReplayLog();
        Logger.setReplaySource(new WPILOGReader(logPath));
        Logger.addDataReceiver(new WPILOGWriter(LogFileUtil.addPathSuffix(logPath, "_replay")));
      }
    }
    Logger.start();
    // #endregion

    robotContainer = new RobotContainer();
  }

  @Override
  public void robotPeriodic() {
    CommandScheduler.getInstance().run();
  }

  @Override
  public void autonomousInit() {
    autonomousCommand = robotContainer.getAutonomousCommand();
    CommandScheduler.getInstance().schedule(autonomousCommand);
  }

  @Override
  public void autonomousExit() {
    if (autonomousCommand != null) autonomousCommand.cancel();
  }

  // Empty on purpose: WPILib prints "Override me!" for each of these that a robot doesn't define.
  @Override
  public void disabledPeriodic() {}

  @Override
  public void autonomousPeriodic() {}

  @Override
  public void teleopPeriodic() {}

  @Override
  public void simulationPeriodic() {}
}
