package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.RobotState;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorRollerState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("poot-manipulator-hold")
@DisplayName("Holding game pieces")
class ManipulatorHoldTest extends PootLessonTest {
  @AfterEach
  void noAlgae() {
    RobotState.setHasAlgae(false);
  }

  private static ManipulatorBench running(ManipulatorRollerState goal, boolean sees) {
    ManipulatorBench b = new ManipulatorBench();
    b.manipulator.setRollerGoal(goal);
    b.seesSomething = sees;
    b.loop();
    b.loop();
    return b;
  }

  @Test
  @DisplayName("With nothing in the claw, the roller runs at the goal's voltage")
  void empty() {
    assertEquals(ManipulatorRollerState.CORAL_INTAKE.getVoltage(), running(ManipulatorRollerState.CORAL_INTAKE, false).roller.volts, 1e-6, "Nothing in the claw: run the goal.");
    assertEquals(ManipulatorRollerState.SCORE_CORAL.getVoltage(), running(ManipulatorRollerState.SCORE_CORAL, false).roller.volts, 1e-6, "Nothing in the claw: run the goal.");
  }

  @Test
  @DisplayName("Holding coral, the roller pulls gently")
  void coral() {
    double v = running(ManipulatorRollerState.STOP, true).roller.volts;
    assertTrue(v < 0 && v > -3, "With coral in, the roller should hold it with a gentle pull (a small negative voltage), not " + v + " V.");
  }

  @Test
  @DisplayName("Picking up algae, the roller holds it hard, and RobotState knows")
  void algae() {
    double v = running(ManipulatorRollerState.ALGAE_INTAKE, true).roller.volts;
    assertTrue(RobotState.isHasAlgae(), "The sensor sees something while intaking algae: tell RobotState the robot has algae.");
    assertTrue(v <= -10, "Algae needs a strong hold, not " + v + " V.");
  }

  @Test
  @DisplayName("Scoring algae pushes it out at full voltage")
  void scoreAlgae() {
    RobotState.setHasAlgae(true);
    assertEquals(ManipulatorRollerState.SCORE_ALGAE.getVoltage(), running(ManipulatorRollerState.SCORE_ALGAE, true).roller.volts, 1e-6, "Scoring algae beats holding it.");
  }
}
