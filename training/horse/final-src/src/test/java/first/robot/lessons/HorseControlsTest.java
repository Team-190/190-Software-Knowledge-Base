package first.robot.lessons;

import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import first.robot.v3_Horse.V3_HorseRobotContainer;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntake;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooter;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.wpilib.driverstation.POVDirection;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.NiDsXboxControllerSim;

/**
 * A test of the robot's button bindings: the whole simulated robot, with the driver's controller
 * (port 0) and the operator's (port 2) in the test's hands.
 */
abstract class HorseControlsTest extends HorseLessonTest {
  protected final NiDsXboxControllerSim driver = new NiDsXboxControllerSim(0);
  protected final NiDsXboxControllerSim operator = new NiDsXboxControllerSim(2);

  protected static V3_HorseRobotContainer container() {
    return Peek.field(SimRobot.get(), "robotContainer");
  }

  protected static V3_HorseIntake intake() {
    return Peek.field(container(), "intake");
  }

  protected static V3_HorseShooter shooter() {
    return Peek.field(container(), "shooter");
  }

  protected static ShooterGoal shooterGoal() {
    return Peek.field(shooter(), "shooterGoal");
  }

  protected static V3_HorseRollerFloor rollerFloor() {
    return Peek.field(container(), "rollerFloor");
  }

  @BeforeEach
  void teleop() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
    letGo();
  }

  @AfterEach
  void letGo() {
    for (NiDsXboxControllerSim c : new NiDsXboxControllerSim[] {driver, operator}) {
      for (int button = 1; button <= 10; button++) c.setRawButton(button, false);
      for (int axis = 0; axis < 6; axis++) c.setRawAxis(axis, 0);
      c.setPOV(POVDirection.CENTER);
      c.notifyNewData();
    }
    loops(3);
  }

  /** Presses or releases, then lets the robot run a few loops. */
  protected void hold(NiDsXboxControllerSim controller, Runnable change) {
    change.run();
    controller.notifyNewData();
    loops(3);
  }
}
