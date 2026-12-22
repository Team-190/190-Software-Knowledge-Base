package first.robot.lessons;

import static first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructure;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.XboxControllerSim;

@Tag("poot-bindings-intake")
@DisplayName("The driver's intake trigger")
class BindingsIntakeTest extends PootLessonTest {
  private final XboxControllerSim driver = new XboxControllerSim(0);

  @BeforeEach
  void teleop() {
    RobotState.setReefHeight(ReefState.STOW);
    enable(RobotMode.TELEOPERATED);
    SimRobot.get().teleopInit(); // what the robot does when teleop starts (RobotState learns the mode)
    loops(2);
  }

  @AfterEach
  void letGo() {
    driver.setLeftTrigger(0);
    DriverStationSim.notifyNewData();
    loops(2);
  }

  @Test
  @DisplayName("Holding the left trigger intakes; letting go finishes the handoff")
  void holdAndRelease() {
    V3_PootSuperstructure ss = simPart("superstructure");
    driver.setLeftTrigger(1);
    DriverStationSim.notifyNewData();
    loops(3);
    assertEquals(GROUND_INTAKE, ss.getTargetState(), "Holding the left trigger, the superstructure heads for GROUND_INTAKE.");
    for (int i = 0; i < 250 && ss.getCurrentState() != GROUND_INTAKE; i++) loops(1);
    assertEquals(GROUND_INTAKE, ss.getCurrentState(), "Held for 5 s, the superstructure should get to GROUND_INTAKE.");
    driver.setLeftTrigger(0);
    DriverStationSim.notifyNewData();
    loops(3);
    assertNotEquals(GROUND_INTAKE, ss.getTargetState(), "Let go, and the intake should stop: run the post-intake sequence.");
    assertEquals(HANDOFF_SPIN, ss.getTargetState(), "On release, finish the handoff (HANDOFF_SPIN).");
  }
}
