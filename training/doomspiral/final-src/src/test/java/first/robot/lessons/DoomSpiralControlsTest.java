package first.robot.lessons;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotContainer;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.GamepadSim;
import org.wpilib.simulation.GenericHIDSim;

/**
 * A test that drives DoomSpiral's controls: the driver's gamepad (port 0) and the operator's X-keys
 * (port 1), on the whole simulated robot, in teleop on the blue alliance.
 */
abstract class DoomSpiralControlsTest extends DoomSpiralLessonTest {
  protected final GamepadSim driver = new GamepadSim(0);
  protected final GenericHIDSim xkeys = new GenericHIDSim(1);

  protected static V1_DoomSpiralRobotContainer container() {
    return Peek.field(SimRobot.get(), "robotContainer");
  }

  protected static SwerveDrive drive() {
    return Peek.field(container(), "drive");
  }

  @BeforeEach
  void teleop() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
    letGo();
  }

  @AfterEach
  void letGo() {
    for (int button = 0; button < 26; button++) driver.setRawButton(button, false);
    for (int axis = 0; axis < 6; axis++) driver.setRawAxis(axis, 0);
    driver.notifyNewData();
    for (int button = 1; button <= 80; button++) xkeys.setRawButton(button, false);
    xkeys.notifyNewData();
    loops(3);
  }

  /** Presses or releases, then lets the robot run a few loops. */
  protected void hold(GenericHIDSim controller, Runnable change) {
    change.run();
    controller.notifyNewData();
    loops(3);
  }
}
