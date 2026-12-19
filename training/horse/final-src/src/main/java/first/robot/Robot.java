// Copyright (c) FIRST and other WPILib contributors.
// Open Source Software; you can modify and/or share it under the terms of
// the WPILib BSD license file in the root directory of this project.

package first.robot;

import edu.wpi.team190.gompeilib.core.GompeiLib;
import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import edu.wpi.team190.gompeilib.core.utility.VirtualSubsystem;
import edu.wpi.team190.gompeilib.core.utility.phoenix.PhoenixUtil;
import first.robot.util.Elastic;
import first.robot.util.HubActivePeriod;
import first.robot.v3_Horse.V3_HorseRobotContainer;
import org.littletonrobotics.junction.LogFileUtil;
import org.littletonrobotics.junction.LoggedRobot;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.networktables.NT4Publisher;
import org.littletonrobotics.junction.wpilog.WPILOGReader;
import org.littletonrobotics.junction.wpilog.WPILOGWriter;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;

public class Robot extends LoggedRobot {
  private Command autonomousCommand;

  private final V3_HorseRobotContainer robotContainer;

  public Robot() {

    // Set up data receivers & replay source
    addDataReceivers(Constants.getMode());

    // Start AdvantageKit logger
    Logger.start();
    GompeiLib.init(Constants.getMode(), Constants.TUNING_MODE, Constants.LOOP_PERIOD_SECONDS);
    robotContainer = new V3_HorseRobotContainer();
  }

  /** Tells AdvantageKit where this mode's logs go. Runs before {@code Logger.start()}. */
  public static void addDataReceivers(RobotMode mode) {
    // #student 02-logging Add AdvantageKit data receivers for this mode: where should logs go on the robot, in sim, and in replay?
    switch (mode) {
      case REAL:
        // Running on a real robot, log to a USB stick ("/U/logs")
        Logger.addDataReceiver(new WPILOGWriter());
        Logger.addDataReceiver(new NT4Publisher());
        break;

      case SIM:
        // Running a physics simulator, log to NT
        // setUseTiming(false);
        Logger.addDataReceiver(new NT4Publisher());
        // setting up maple sim field
        break;

      case REPLAY:
        // Replaying a log, set up replay source
        // Run as fast as possible
        String logPath = LogFileUtil.findReplayLog();
        Logger.setReplaySource(new WPILOGReader(logPath));
        Logger.addDataReceiver(new WPILOGWriter(LogFileUtil.addPathSuffix(logPath, "_sim")));
        break;
    }
    // #else
    // Logger.addDataReceiver(new NT4Publisher());
    // #endstudent
  }

  @Override
  public void robotPeriodic() {
    // Refresh all registered CTRE status signals before any subsystem reads its inputs
    // #student 03-robot-periodic Every 20 ms: refresh CTRE signals, run virtual subsystems, the command scheduler, and the container (order matters).
    PhoenixUtil.refreshAll();
    VirtualSubsystem.periodicAll();
    CommandScheduler.getInstance().run();
    robotContainer.robotPeriodic();
    // #else
    // CommandScheduler.getInstance().run();
    // #endstudent
  }

  @Override
  public void disabledInit() {
    Elastic.selectTab("Autonomous");
  }

  @Override
  public void disabledPeriodic() {}

  @Override
  public void disabledExit() {}

  @Override
  public void autonomousInit() {
    Elastic.selectTab("Autonomous");
    // #student 04-auto-and-teleop Get the selected auto from the container and schedule it (if there is one).
    autonomousCommand = robotContainer.getAutonomousCommand();

    if (autonomousCommand != null) {
      CommandScheduler.getInstance().schedule(autonomousCommand);
    }
    // #else
    // #endstudent
  }

  @Override
  public void autonomousPeriodic() {}

  @Override
  public void autonomousExit() {}

  @Override
  public void teleopInit() {
    Elastic.selectTab("Teleoperated");
    HubActivePeriod.initialize();
    // #student 04-auto-and-teleop When teleop starts, stop the auto if it is still running.
    if (autonomousCommand != null) {
      autonomousCommand.cancel();
    }
    // #else
    // #endstudent
  }

  @Override
  public void teleopPeriodic() {}

  @Override
  public void teleopExit() {}

  @Override
  public void utilityInit() {
    CommandScheduler.getInstance().cancelAll();
  }

  @Override
  public void utilityPeriodic() {}

  @Override
  public void utilityExit() {}
}
