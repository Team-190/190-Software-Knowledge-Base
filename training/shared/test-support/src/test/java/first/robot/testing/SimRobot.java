package first.robot.testing;

import first.robot.Robot;
import org.wpilib.hardware.hal.HAL;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.system.RobotController;

/**
 * The whole robot, built once per test run, for lessons about {@code Robot} itself. Building it
 * starts AdvantageKit and builds the robot container, so tests share one instead of each making
 * their own.
 */
public final class SimRobot {
  private static Robot robot;

  private SimRobot() {}

  /** The shared robot, built the first time it's asked for. */
  public static synchronized Robot get() {
    if (robot == null) {
      HAL.initialize();
      DriverStationSim.setDsAttached(true);
      DriverStationSim.notifyNewData();
      robot = new Robot();
      // AdvantageKit's clock only moves when the robot loop logs a cycle, which tests don't run.
      // Use the simulator's clock instead, so timers (waits, timeouts) follow the test's time.
      RobotController.setTimeSource(RobotController::getMonotonicTime);
    }
    return robot;
  }
}
