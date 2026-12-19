package first.robot.testing;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.hardware.hal.HAL;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.SimHooks;

/**
 * What every lesson's tests start from: WPILib's simulator, with time stopped so a test moves it
 * forward itself, and a command scheduler with nothing scheduled.
 *
 * <p>Each lesson has its own test class, tagged with the lesson's id (e.g. {@code
 * @Tag("01-robot-mode")}). {@code ./gradlew test -Plesson=01-robot-mode} runs just that lesson's
 * tests; the IDE's <b>Check my lesson</b> does the same.
 */
public abstract class LessonTest {
  /** One robot loop, in seconds. */
  protected static final double LOOP = 0.02;

  @BeforeAll
  static void startSimulator() {
    HAL.initialize();
    SimHooks.pauseTiming();
    DriverStationSim.setDsAttached(true);
    DriverStationSim.notifyNewData();
  }

  @BeforeEach
  void clearScheduler() {
    CommandScheduler scheduler = CommandScheduler.getInstance();
    // The robot's own button bindings stay: the controls lessons test them.
    scheduler.cancelAll();
    disable();
  }

  /**
   * Enables the robot in {@code mode} (AUTONOMOUS or TELEOPERATED), as the Driver Station would.
   * While the robot is disabled, the scheduler won't run commands that don't ignore disable.
   */
  protected static void enable(RobotMode mode) {
    DriverStationSim.setRobotMode(mode);
    DriverStationSim.setEnabled(true);
    DriverStationSim.notifyNewData();
  }

  /** Disables the robot. Every test starts disabled. */
  protected static void disable() {
    DriverStationSim.setEnabled(false);
    DriverStationSim.notifyNewData();
  }

  /** Moves time forward {@code loops} robot loops, running the command scheduler each loop. */
  protected static void loops(int loops) {
    for (int i = 0; i < loops; i++) {
      SimHooks.stepTiming(LOOP);
      DriverStationSim.notifyNewData();
      CommandScheduler.getInstance().run();
    }
  }

  /** Moves time forward about {@code seconds}, running the command scheduler each loop. */
  protected static void seconds(double seconds) {
    loops((int) Math.round(seconds / LOOP));
  }

  /** Whether {@code command} is scheduled right now. */
  protected static boolean isScheduled(Command command) {
    return CommandScheduler.getInstance().isScheduled(command);
  }
}
