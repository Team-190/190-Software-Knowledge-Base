package first.robot;

import edu.wpi.team190.gompeilib.core.GompeiLib;
import choreo.Choreo;
import com.ctre.phoenix6.SignalLogger;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState.RobotMode;
import first.robot.subsystems.v2_Redundancy.V2_RedundancyRobotContainer;
import first.robot.util.Alert;
import first.robot.util.Alert.AlertType;
import first.robot.util.CanivoreReader;
import first.robot.util.PhoenixUtil;
import edu.wpi.team190.gompeilib.core.utility.VirtualSubsystem;
import java.io.File;
import java.lang.reflect.InvocationTargetException;
import java.util.HashMap;
import java.util.Map;
import java.util.function.BiConsumer;
import org.littletonrobotics.junction.LogFileUtil;
import org.littletonrobotics.junction.LoggedRobot;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.networktables.NT4Publisher;
import org.littletonrobotics.junction.wpilog.WPILOGReader;
import org.littletonrobotics.junction.wpilog.WPILOGWriter;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.math.util.MathShared;
import org.wpilib.math.util.MathSharedStore;
import org.wpilib.system.Filesystem;
import org.wpilib.system.RobotController;
import org.wpilib.system.Timer;

/**
 * The VM is configured to automatically run this class, and to call the functions corresponding to
 * each mode, as described in the TimedRobot documentation. If you change the name of this class or
 * the package after creating this project, you must also update the build.gradle file in the
 * project.
 */
public class Robot extends LoggedRobot {
  private static final double lowBatteryVoltage = 10.0;
  private static final double lowBatteryDisabledTime = 1.5;

  @SuppressWarnings("unused")
  private static final double canErrorTimeThreshold = 0.5;

  @SuppressWarnings("unused")
  private static final double canivoreErrorTimeThreshold = 0.5;

  private static double startupTimestamp = Double.NEGATIVE_INFINITY;

  private final Timer canErrorTimer = new Timer();
  private final Timer canErrorTimerInitial = new Timer();
  private final Timer canivoreErrorTimer = new Timer();
  private final Timer disabledTimer = new Timer();
  private final Alert logReceiverQueueAlert =
      new Alert("Logging queue exceeded capacity, data will NOT be logged.", AlertType.WARNING);
  private final Alert lowBatteryAlert =
      new Alert(
          "Battery voltage is very low, consider turning off the robot or replacing the battery.",
          AlertType.WARNING);

  @SuppressWarnings("unused")
  private final Alert canErrorAlert =
      new Alert("CAN errors detected, robot may not be controllable.", AlertType.ERROR);

  @SuppressWarnings("unused")
  private final Alert canivoreErrorAlert =
      new Alert("CANivore errors detected, robot may not be controllable.", AlertType.ERROR);

  @SuppressWarnings("unused")
  private final CanivoreReader canivoreReader = new CanivoreReader("Drive");

  private static final double loopOverrunWarningTimeout = 1;

  private Command autonomousCommand;
  private RobotContainer robotContainer;

  public Robot() {
    super(Constants.LOOP_PERIOD_SECONDS);
    // GompeiLib reads the mode, tuning flag and loop period from here (its tunables and
    // components need it before any constants class loads).
    GompeiLib.init(
        edu.wpi.team190.gompeilib.core.robot.RobotMode.valueOf(Constants.getMode().name()),
        Constants.TUNING_MODE,
        Constants.LOOP_PERIOD_SECONDS);
    SignalLogger.enableAutoLogging(false);
    // Record metadata
    Logger.recordMetadata("ProjectName", BuildConstants.MAVEN_NAME);
    Logger.recordMetadata("BuildDate", BuildConstants.BUILD_DATE);
    Logger.recordMetadata("GitSHA", BuildConstants.GIT_SHA);
    Logger.recordMetadata("GitDate", BuildConstants.GIT_DATE);
    Logger.recordMetadata("GitBranch", BuildConstants.GIT_BRANCH);
    switch (BuildConstants.DIRTY) {
      case 0:
        Logger.recordMetadata("GitDirty", "All changes committed");
        break;
      case 1:
        Logger.recordMetadata("GitDirty", "Uncomitted changes");
        break;
      default:
        Logger.recordMetadata("GitDirty", "Unknown");
        break;
    }

    // Set up data receivers & replay source
    // #student reef-logging Add AdvantageKit data receivers for each mode: where do logs go on the robot, in sim, and in replay?
    switch (Constants.getMode()) {
      case REAL:
        // Running on a real robot, log to a USB stick ("/U/logs")
        Logger.addDataReceiver(new WPILOGWriter());
        Logger.addDataReceiver(new NT4Publisher());
        break;

      case SIM:
        // Running a physics simulator, log to NT
        // setUseTiming(false);
        Logger.addDataReceiver(new NT4Publisher());
        break;

      case REPLAY:
        // Replaying a log, set up replay source
        setUseTiming(false); // Run as fast as possible
        String logPath = LogFileUtil.findReplayLog();
        Logger.setReplaySource(new WPILOGReader(logPath));
        Logger.addDataReceiver(new WPILOGWriter(LogFileUtil.addPathSuffix(logPath, "_sim")));
        break;
    }
    // #else
    // #endstudent

    // Start AdvantageKit logger
    Logger.start();

    // Start timers
    canErrorTimer.restart();
    canErrorTimerInitial.restart();
    canivoreErrorTimer.restart();
    disabledTimer.reset();
    disabledTimer.start();
    // Each robot's Choreo trajectories are in deploy/<robot>/choreo. Point Choreo there before the
    // robot container is built: some autos load their trajectories while it is constructed.
    try {
      var m = Choreo.class.getDeclaredMethod("setChoreoDir", File.class);
      m.setAccessible(true);
      m.invoke(
          null,
          new File(
              Filesystem.getDeployDirectory(),
              Constants.ROBOT.name().toLowerCase().replaceFirst("_sim", "") + "/choreo"));
    } catch (NoSuchMethodException | InvocationTargetException | IllegalAccessException e) {
      throw new RuntimeException(e);
    }

    RobotController.setBrownoutVoltages(6, 6.5);
    // Instantiate our RobotContainer. This will perform all our button bindings,
    // and put our autonomous chooser on the dashboard.
    robotContainer =
        switch (Constants.ROBOT) {
          case V2_REDUNDANCY, V2_REDUNDANCY_SIM -> new V2_RedundancyRobotContainer();
          default -> new RobotContainer() {};
        };

    setLoopOverrunWarningTimeout(loopOverrunWarningTimeout);
    CommandScheduler.getInstance().setPeriod(loopOverrunWarningTimeout);

    // Silence Rotation2d warnings
    var mathShared = MathSharedStore.getMathShared();
    MathSharedStore.setMathShared(
        new MathShared() {
          @Override
          public void reportError(String error, StackTraceElement[] stackTrace) {
            if (error.startsWith("x and y components of Rotation2d are zero")) {
              return;
            }
            mathShared.reportError(error, stackTrace);
          }

          @Override
          public double getTimestamp() {
            return mathShared.getTimestamp();
          }
        });

    // Log active commands
    Map<String, Integer> commandCounts = new HashMap<>();
    BiConsumer<Command, Boolean> logCommandFunction =
        (Command command, Boolean active) -> {
          String name = command.getName();
          int count = commandCounts.getOrDefault(name, 0) + (active ? 1 : -1);
          commandCounts.put(name, count);
          Logger.recordOutput(
              "CommandsUnique/" + name + "_" + Integer.toHexString(command.hashCode()), active);
          Logger.recordOutput("CommandsAll/" + name, count > 0);
        };
    CommandScheduler.getInstance()
        .onCommandInitialize((Command command) -> logCommandFunction.accept(command, true));
    CommandScheduler.getInstance()
        .onCommandFinish((Command command) -> logCommandFunction.accept(command, false));
    CommandScheduler.getInstance()
        .onCommandInterrupt((Command command) -> logCommandFunction.accept(command, false));

    startupTimestamp = Timer.getTimestamp();
  }

  /** This function is called periodically during all modes. */
  @Override
  public void robotPeriodic() {
    // Runs the Scheduler. This is responsible for polling buttons, adding
    // newly-scheduled commands, running already-scheduled commands, removing
    // finished or interrupted commands, and running subsystem periodic() methods.
    // This must be called from the robot's periodic block in order for anything in
    // the Command-based framework to work.

    // #student reef-robot-periodic Every 20 ms: refresh CTRE signals, run the container, the virtual subsystems, then the command scheduler.
    PhoenixUtil.refreshAll();

    robotContainer.robotPeriodic();

    VirtualSubsystem.periodicAll();

    CommandScheduler.getInstance().run();
    // #else
    // #endstudent

    // Check logging fault
    logReceiverQueueAlert.set(Logger.getReceiverQueueFault());

    // Update low battery alert
    if (RobotState.RobotMode.enabled()) {
      disabledTimer.reset();
    }
    if (RobotController.getBatteryVoltage() < lowBatteryVoltage
        && disabledTimer.hasElapsed(lowBatteryDisabledTime)) {
      lowBatteryAlert.set(true);
    }
  }

  /** This function is called once when the robot is disabled. */
  @Override
  public void disabledInit() {
    RobotState.setMode(RobotMode.DISABLED);
  }

  /** This function is called periodically when disabled. */
  @Override
  public void disabledPeriodic() {}

  /** This autonomous runs the autonomous command selected by your {@link RobotContainer} class. */
  @Override
  public void autonomousInit() {
    RobotState.setMode(RobotState.RobotMode.AUTO);

    RobotState.setReefHeight(ReefState.L4);

    // #student reef-auto-teleop Get the chosen auto from the container and schedule it.
    autonomousCommand = robotContainer.getAutonomousCommand();

    if (autonomousCommand != null) {
      CommandScheduler.getInstance().schedule(autonomousCommand);
    }
    // #else
    // #endstudent
  }

  /** This function is called periodically during autonomous. */
  @Override
  public void autonomousPeriodic() {}

  /** This function is called once when teleop is enabled. */
  @Override
  public void teleopInit() {
    // This makes sure that the autonomous stops running when
    // teleop starts running. If you want the autonomous to
    // continue until interrupted by another command, remove
    // this line or comment it out.
    // #student reef-auto-teleop When teleop starts, stop the auto if it is still running.
    if (autonomousCommand != null) {
      autonomousCommand.cancel();
    }
    // #else
    // #endstudent
    RobotState.setMode(RobotMode.TELEOP);
  }

  /** This function is called periodically during operator control. */
  @Override
  public void teleopPeriodic() {}

  /** This function is called once when test mode is enabled. */
  @Override
  public void utilityInit() {
    // Cancels all running commands at the start of test mode.
    CommandScheduler.getInstance().cancelAll();
  }

  /** This function is called periodically during test mode. */
  @Override
  public void utilityPeriodic() {}

  /** This function is called once when the robot is first started up. */
  @Override
  public void simulationInit() {}

  /** This function is called periodically whilst in simulation. */
  @Override
  public void simulationPeriodic() {}

  public static boolean isJitting() {
    return Timer.getTimestamp() - startupTimestamp <= 45.0;
  }
}
